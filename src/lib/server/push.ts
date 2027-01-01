/** Notifikasi pengingat ke HP, walau PokéDo sedang ditutup. */
import { createHash, timingSafeEqual } from 'node:crypto';
import { generateVAPIDKeys, sendNotification, type PushSubscription } from 'web-push';
import { SHEETS_WEBHOOK_SECRET } from '$app/env/private';
import { loadAll } from './data.ts';
import { sql } from './db.ts';
import { addDays, localNow, zonedMs } from '../dates.ts';
import { SELF, stateKey } from '../engine.ts';
import { remindersOn } from '../reminders.ts';
import { DEFAULT_SETTINGS } from '../defaults.ts';

const MINUTE = 60_000;
/** Kiriman yang gagal dicoba lagi selama rentang ini */
const WINDOW = 15;

async function config(key: string) {
	return (await sql<{ value: string }>('SELECT value FROM app_config WHERE key = $1', [key]))[0]?.value;
}
const setConfig = (key: string, value: string) => sql('INSERT INTO app_config (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [key, value]);

/** Kunci pengirim dibuat sekali, lalu disimpan di database. */
async function vapid() {
	let raw = await config('vapid');
	if (!raw) {
		await sql("INSERT INTO app_config (key, value) VALUES ('vapid', $1) ON CONFLICT (key) DO NOTHING", [JSON.stringify(generateVAPIDKeys())]);
		raw = (await config('vapid'))!;
	}
	return JSON.parse(raw) as { publicKey: string; privateKey: string };
}
export const publicKey = async () => (await vapid()).publicKey;

const HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];
export function validSubscription(s: any): s is PushSubscription {
	try {
		const url = new URL(s.endpoint);
		const key = (v: unknown, max: number) => typeof v === 'string' && v.length <= max && /^[\w-]+=*$/.test(v);
		return url.protocol === 'https:' && !url.port && s.endpoint.length < 1000 && HOSTS.some((h) => h.test(url.hostname)) && key(s.keys?.p256dh, 120) && key(s.keys?.auth, 60);
	} catch {
		return false;
	}
}

export async function subscribe(userId: string, s: PushSubscription) {
	await sql(
		`INSERT INTO push_subs (endpoint, user_id, p256dh, auth) VALUES ($1,$2,$3,$4)
		 ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, created_at = now()`,
		[s.endpoint, userId, s.keys.p256dh, s.keys.auth]
	);
	// Paling banyak 10 perangkat; yang terlama dilepas.
	await sql('DELETE FROM push_subs WHERE user_id = $1 AND endpoint NOT IN (SELECT endpoint FROM push_subs WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10)', [userId]);
}
export const unsubscribe = (userId: string, endpoint: string) => sql('DELETE FROM push_subs WHERE user_id = $1 AND endpoint = $2', [userId, endpoint]);

/** Kirim ke semua perangkat pengguna. Perangkat yang sudah tidak ada dihapus. */
export async function notifyUser(userId: string, message: object) {
	const [subs, keys] = await Promise.all([sql('SELECT * FROM push_subs WHERE user_id = $1', [userId]), vapid()]);
	let sent = 0, retry = 0;
	await Promise.all(
		subs.map(async (s) => {
			try {
				await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message), {
					vapidDetails: { subject: 'https://poke-do.vercel.app', ...keys }, TTL: 3600, urgency: 'high', timeout: 8000
				});
				sent++;
			} catch (e) {
				const code = (e as { statusCode?: number }).statusCode;
				if (code === 404 || code === 410) await unsubscribe(userId, s.endpoint);
				else {
					retry++;
					console.error('[push]', code ?? '', e instanceof Error ? e.message : e);
				}
			}
		})
	);
	return { sent, retry, devices: subs.length };
}

export function secretOk(given: string | null) {
	if (!SHEETS_WEBHOOK_SECRET || !given) return false;
	const h = (s: string) => createHash('sha256').update(s).digest();
	return timingSafeEqual(h(given), h(SHEETS_WEBHOOK_SECRET));
}

async function audience() {
	const users = await sql('SELECT DISTINCT u.id, u.settings FROM users u JOIN push_subs p ON p.user_id = u.id');
	return Promise.all(
		users.map(async (u) => {
			const { todos, states } = await loadAll(u.id);
			return { id: u.id as string, tz: (u.settings?.tz ?? DEFAULT_SETTINGS.tz) as string, todos, states: Object.fromEntries(states.map((s) => [stateKey(s.todoId, s.occ), s])) };
		})
	);
}

/** Waktu pengingat 7 hari ke depan (menit sejak 1970, basis 36), supaya Apps Script tahu kapan harus memanggil. */
export async function upcoming(at = Date.now(), people?: Awaited<ReturnType<typeof audience>>) {
	const out = new Set<number>();
	for (const p of people ?? (await audience())) {
		const today = localNow(p.tz, new Date(at)).date;
		for (let i = 0; i < 8; i++) {
			const day = addDays(today, i);
			for (const r of remindersOn(p.todos, p.states, day)) {
				const m = Math.floor(zonedMs(day, r.time, p.tz) / MINUTE);
				if (m * MINUTE > at) out.add(m);
			}
		}
	}
	return [...out].sort((a, b) => a - b).slice(0, 800).map((m) => m.toString(36)).join(',');
}

/** Dipanggil Apps Script saat ada pengingat yang jatuh tempo. */
export async function sendDue(at = Date.now()) {
	const people = await audience();
	let sent = 0;
	for (const p of people) {
		// Dua tanggal, supaya pengingat 23:59 tidak hilang saat hari berganti.
		const days = new Set([localNow(p.tz, new Date(at - WINDOW * MINUTE)).date, localNow(p.tz, new Date(at)).date]);
		for (const day of days)
			for (const { o, time } of remindersOn(p.todos, p.states, day)) {
				const due = zonedMs(day, time, p.tz);
				if (due > at || due <= at - WINDOW * MINUTE) continue;
				const key = `${o.key}:${day}T${time}`;
				const fresh = await sql('INSERT INTO push_log (key) VALUES ($1) ON CONFLICT (key) DO NOTHING RETURNING key', [key]);
				if (!fresh.length) continue;
				const ids = o.todo.subtasks.length ? o.todo.subtasks.map((s) => s.id) : [SELF];
				const r = await notifyUser(p.id, {
					title: `${time} ${o.todo.title}`,
					body: o.total > 1 ? `Progres ${o.done}/${o.total}. Ayo lanjutkan!` : 'Waktunya dikerjakan!',
					tag: `${o.key}:${time}`, url: '/tugas', todo: { id: o.todo.id, occ: o.occ, ids }
				});
				sent += r.sent;
				if (!r.sent && r.retry) await sql('DELETE FROM push_log WHERE key = $1', [key]);
			}
	}
	await sql("DELETE FROM push_log WHERE created_at < now() - interval '3 days'");
	await setConfig('last_ping', String(at));
	return { sent, jadwal: await upcoming(at, people) };
}

/** true bila Apps Script pernah memanggil dalam 13 jam terakhir (ia melapor minimal tiap 12 jam) */
export async function schedulerAlive() {
	return Date.now() - Number((await config('last_ping')) ?? 0) < 13 * 60 * MINUTE;
}
