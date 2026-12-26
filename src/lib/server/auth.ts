import { createHash, randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Cookies } from '@sveltejs/kit';
import { sql } from './db.ts';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from '../defaults.ts';
import type { SessionUser } from '../types.ts';

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number, o: object) => Promise<Buffer>;
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const COOKIE = 'pokedo_session';
const DAYS = 60;

export async function hashPassword(password: string) {
	const salt = randomBytes(16);
	return `${salt.toString('hex')}:${(await scrypt(password.normalize('NFKC'), salt, 32, COST)).toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string) {
	const [salt, hash] = stored.split(':');
	const got = await scrypt(password.normalize('NFKC'), Buffer.from(salt, 'hex'), 32, COST);
	return timingSafeEqual(got, Buffer.from(hash, 'hex'));
}

// Dipakai saat email tidak ditemukan, supaya lama prosesnya sama.
const DUMMY = `${'00'.repeat(16)}:${'00'.repeat(32)}`;

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

const toUser = (r: any): SessionUser => ({
	id: r.id, name: r.name, email: r.email, avatar: r.avatar,
	settings: { ...DEFAULT_SETTINGS, ...r.settings },
	createdAt: new Date(r.created_at).toISOString(),
	syncedAt: r.synced_at ? new Date(r.synced_at).toISOString() : null
});

export async function createSession(userId: string, cookies: Cookies, secure: boolean) {
	const token = randomBytes(32).toString('base64url');
	const expires = new Date(Date.now() + DAYS * 86_400_000);
	await sql('DELETE FROM sessions WHERE user_id = $1 AND expires_at < now()', [userId]);
	await sql('INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, $3)', [sha(token), userId, expires.toISOString()]);
	cookies.set(COOKIE, token, { path: '/', httpOnly: true, sameSite: 'lax', secure, expires });
}

export async function readSession(cookies: Cookies): Promise<SessionUser | null> {
	const token = cookies.get(COOKIE);
	if (!token) return null;
	const [row] = await sql('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $1 AND s.expires_at > now()', [sha(token)]);
	return row ? toUser(row) : null;
}

export async function endSession(cookies: Cookies) {
	const token = cookies.get(COOKIE);
	if (token) await sql('DELETE FROM sessions WHERE id = $1', [sha(token)]);
	cookies.delete(COOKIE, { path: '/' });
}

/** Keluarkan semua perangkat lain, misalnya setelah ganti kata sandi. */
export async function endOtherSessions(userId: string, cookies: Cookies) {
	await sql('DELETE FROM sessions WHERE user_id = $1 AND id <> $2', [userId, sha(cookies.get(COOKIE) ?? '')]);
}

/** true bila masih di bawah batas percobaan */
export async function allowAttempt(key: string, max: number, minutes: number) {
	const [row] = await sql<{ hits: number }>(
		`INSERT INTO throttles (key, hits, reset_at) VALUES ($1, 1, now() + make_interval(mins => $2::int))
		 ON CONFLICT (key) DO UPDATE SET
			hits = CASE WHEN throttles.reset_at < now() THEN 1 ELSE throttles.hits + 1 END,
			reset_at = CASE WHEN throttles.reset_at < now() THEN now() + make_interval(mins => $2::int) ELSE throttles.reset_at END
		 RETURNING hits`,
		[sha(key), minutes]
	);
	return row.hits <= max;
}

export async function login(email: string, password: string): Promise<string | null> {
	const [row] = await sql('SELECT id, pass_hash FROM users WHERE email = $1', [email]);
	const ok = await verifyPassword(password, row?.pass_hash ?? DUMMY);
	return row && ok ? row.id : null;
}

export async function register(name: string, email: string, password: string, avatar: number, tz: string): Promise<string | null> {
	const id = randomUUID();
	const rows = await sql(
		`INSERT INTO users (id, email, name, pass_hash, avatar, settings) VALUES ($1, $2, $3, $4, $5, $6)
		 ON CONFLICT (email) DO NOTHING RETURNING id`,
		[id, email, name, await hashPassword(password), avatar, JSON.stringify({ tz })]
	);
	if (!rows.length) return null;
	for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
		await sql('INSERT INTO categories (id, user_id, name, color, icon, level, position) VALUES ($1,$2,$3,$4,$5,$6,$7)', [randomUUID(), id, c.name, c.color, c.icon, c.level, i]);
	}
	return id;
}
