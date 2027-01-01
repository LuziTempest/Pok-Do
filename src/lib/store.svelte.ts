import { getContext, setContext } from 'svelte';
import { BY_ID, monFor, RARE_AT, STARTERS, TEAM_MAX, type Makhluk } from './makhluk.ts';
import { addDays, localNow, type Now } from './dates.ts';
import { expand, mainList, nextOccurrence, SELF, stateKey, type StateMap } from './engine.ts';
import { forget, readQueue, savePage, writeData, writeQueue, type AppData } from './offline.ts';
import { push } from './push.svelte.ts';
import { remindersOn } from './reminders.ts';
import { setSound, sfx } from './sfx.ts';
import type { Category, Manual, OccState, Occurrence, SessionUser, Settings, Status, Todo, TodoInput } from './types.ts';

interface Bundle {
	todos: Todo[];
	states: OccState[];
	categories: Category[];
}
export interface Toast {
	id: number;
	text: string;
	kind: 'ok' | 'error' | 'win';
}
export interface Encounter {
	mode: 'appear' | 'catch' | 'rare';
	mon: Makhluk;
	rare: boolean;
	title: string;
}
export interface Ring {
	o: Occurrence;
	time: string;
}

class NetworkError extends Error {}

async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
	let res: Response;
	try {
		res = await fetch(path, { method, headers: { accept: 'application/json', ...(data === undefined ? {} : { 'content-type': 'application/json' }) }, body: data === undefined ? undefined : JSON.stringify(data), signal: AbortSignal.timeout(25_000) });
	} catch {
		throw new NetworkError('Tidak bisa terhubung. Periksa internet kamu, lalu coba lagi.');
	}
	const out = await res.json().catch(() => ({}));
	if (res.status === 401) location.href = '/?keluar';
	if (!res.ok) throw new Error(out.message ?? 'Terjadi kesalahan di server. Coba lagi.');
	return out as T;
}

export class AppStore {
	user = $state<SessionUser>()!;
	todos = $state.raw<Todo[]>([]);
	states = $state.raw<StateMap>({});
	categories = $state.raw<Category[]>([]);
	now = $state.raw<Now>(localNow());
	toasts = $state<Toast[]>([]);
	ring = $state.raw<Ring | null>(null);
	encounter = $state.raw<Encounter | null>(null);
	/** Form yang sedang terbuka: todo yang diubah, atau tanggal awal untuk yang baru */
	editing = $state.raw<{ todo?: Todo; date?: string } | null>(null);
	sheets: boolean;
	syncState = $state<'idle' | 'waiting' | 'busy' | 'error'>('idle');
	syncError = $state('');
	/** Centangan yang belum sampai ke server */
	queued = $state.raw<StateMap>({});
	offline = $state(false);
	waiting = $derived(Object.keys(this.queued).length);

	settings = $derived(this.user.settings);
	cats = $derived(new Map(this.categories.map((c) => [c.id, c])));
	list = $derived(mainList(this.todos, this.states, this.now));
	/** Seluruh riwayat sejak tugas pertama sampai hari ini, untuk laporan */
	history = $derived.by(() => {
		const first = this.todos.reduce((a, t) => (t.date < a ? t.date : a), this.now.date);
		return expand(this.todos, this.states, first, this.now.date, this.now);
	});
	/** Buku makhluk: berapa tugas selesai untuk tiap makhluk */
	dex = $derived.by(() => {
		const count = new Map<string, number>();
		for (const o of this.history) {
			if (o.status !== 'done') continue;
			const { id } = this.#monOf(o);
			// Yang terakhir tertangkap berada di urutan akhir.
			const n = (count.get(id) ?? 0) + 1;
			count.delete(id);
			count.set(id, n);
		}
		return count;
	});
	/** Makhluk yang tampil di desa: pilihan sendiri, atau yang terakhir tertangkap */
	team = $derived.by(() => {
		const chosen = this.settings.team.filter((id) => BY_ID.has(id));
		if (chosen.length) return chosen;
		return [...new Set([...[...this.dex.keys()].reverse().slice(0, 5), ...STARTERS])].slice(0, 5);
	});
	xp = $derived(
		Object.values(this.states).reduce((sum, s) => sum + (s.completedAt ? 20 : 0) + s.done.filter((d) => d !== SELF).length * 5, 0)
	);
	level = $derived(Math.floor(Math.sqrt(this.xp / 40)) + 1);
	levelProgress = $derived.by(() => {
		const from = 40 * (this.level - 1) ** 2, to = 40 * this.level ** 2;
		return { have: this.xp - from, need: to - from };
	});

	#queue: Promise<unknown> = Promise.resolve();
	#pending = 0;
	#syncTimer: ReturnType<typeof setTimeout> | undefined;
	#lastCheck = `${this.now.date}T${this.now.time}`;
	#snoozed: { at: string; ring: Ring }[] = [];
	#loadedAt = Date.now();
	#toastId = 0;

	constructor(data: AppData & { offline: boolean }) {
		this.user = data.user;
		this.sheets = data.sheets;
		this.offline = data.offline;
		this.queued = readQueue(data.user.id);
		this.#take(data);
		setSound(data.user.settings.sound);
		if (!data.offline) void savePage();
		if (this.waiting || data.offline) void this.reconnect();
	}

	/** Simpan salinan terbaru di perangkat setiap kali ada perubahan. */
	persist() {
		writeData({ user: $state.snapshot(this.user), sheets: this.sheets, todos: this.todos, states: Object.values(this.states), categories: this.categories });
	}

	#setQueue(q: StateMap) {
		this.queued = q;
		writeQueue(this.user.id, q);
	}

	#flushing = false;
	/** Kirim centangan yang tertunda, lalu ambil data terbaru. */
	async reconnect() {
		if (this.#flushing || !navigator.onLine) return;
		this.#flushing = true;
		try {
			for (const [key, s] of Object.entries(this.queued)) {
				try {
					await this.#write(() => api(`/api/todos/${s.todoId}/state`, 'PUT', s));
				} catch (e) {
					if (e instanceof NetworkError) return;
					// Ditolak server, misalnya to-do sudah dihapus dari perangkat lain.
				}
				this.#dequeue(key, s);
				this.queueSync();
			}
			await this.#queue; // tunggu semua penulisan benar-benar selesai
			await this.refresh(true);
		} finally {
			this.#flushing = false;
		}
	}
	#dequeue(key: string, sent: OccState) {
		if (this.queued[key] !== sent) return; // sudah ada centangan yang lebih baru
		const { [key]: _, ...rest } = this.queued;
		this.#setQueue(rest);
	}

	#take(b: Bundle) {
		this.todos = b.todos;
		this.categories = b.categories;
		this.states = { ...Object.fromEntries(b.states.map((s) => [stateKey(s.todoId, s.occ), s])), ...this.queued };
		this.#loadedAt = Date.now();
	}

	/** Penulisan dijalankan berurutan supaya klik cepat tidak saling menimpa. */
	#write<T>(fn: () => Promise<T>): Promise<T> {
		this.#pending++;
		const p = this.#queue.then(fn);
		this.#queue = p.catch(() => {}).finally(() => this.#pending--);
		return p;
	}

	#monOf = (o: Pick<Occurrence, 'todo' | 'date'>) => monFor(o.todo, o.date, this.cats.get(o.todo.categoryId ?? ''));
	rare = (id: string) => (this.dex.get(id) ?? 0) >= RARE_AT;
	mon = (o: Pick<Occurrence, 'todo' | 'date'>) => {
		const mon = this.#monOf(o);
		return { mon, rare: this.rare(mon.id) };
	};
	monById = (id: string) => BY_ID.get(id);
	toggleTeam(id: string) {
		const team = this.settings.team.length ? this.settings.team : this.team;
		if (!team.includes(id) && team.length >= TEAM_MAX) return this.toast(`Maksimal ${TEAM_MAX} makhluk di desa. Lepas satu dulu.`, 'error');
		void this.saveSettings({ team: team.includes(id) ? team.filter((x) => x !== id) : [...team, id] });
	}

	#encounterTimer: ReturnType<typeof setTimeout> | undefined;
	meet(mode: Encounter['mode'], o: Pick<Occurrence, 'todo' | 'date'>) {
		const { mon, rare } = this.mon(o);
		clearTimeout(this.#encounterTimer);
		this.encounter = { mode, mon, rare, title: o.todo.title };
		this.#encounterTimer = setTimeout(() => (this.encounter = null), mode === 'appear' ? 3000 : 2600);
	}

	toast(text: string, kind: Toast['kind'] = 'ok') {
		const id = ++this.#toastId;
		this.toasts.push({ id, text, kind });
		setTimeout(() => (this.toasts = this.toasts.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3200);
	}
	fail(e: unknown) {
		sfx('error');
		this.toast(e instanceof Error ? e.message : 'Terjadi kesalahan.', 'error');
	}

	// -------------------------------------------------------------- waktu

	tick() {
		const now = localNow();
		if (now.time !== this.now.time || now.date !== this.now.date) {
			const newDay = now.date !== this.now.date;
			const before = newDay ? this.list.filter((o) => o.status === 'missed').length : 0;
			this.now = now;
			if (newDay) {
				const late = this.list.filter((o) => o.status === 'missed').length - before;
				this.toast(late > 0 ? `Hari berganti. ${late} tugas kemarin masuk ke Terlewat.` : 'Hari baru dimulai!');
				this.queueSync();
			}
		}
		const stamp = `${now.date}T${now.time}`;
		if (stamp <= this.#lastCheck) return;
		const due: Ring[] = [];
		for (const r of remindersOn(this.todos, this.states, now.date)) {
			const at = `${now.date}T${r.time}`;
			if (at > this.#lastCheck && at <= stamp) due.push(r);
		}
		for (const s of this.#snoozed.filter((s) => s.at <= stamp)) due.push(s.ring);
		this.#snoozed = this.#snoozed.filter((s) => s.at > stamp);
		this.#lastCheck = stamp;
		for (const r of due) this.#notify(r);
	}

	#notify(r: Ring) {
		sfx('alarm');
		this.ring = r;
		// Bila notifikasi dari server aktif, perangkat tidak perlu membuat notifikasi sendiri.
		if (this.settings.notify && !(push.on && push.scheduler && this.sheets) && 'Notification' in window && Notification.permission === 'granted') {
			const opts = { body: r.o.total > 1 ? `Progres ${r.o.done}/${r.o.total}. Ayo lanjutkan!` : 'Waktunya dikerjakan!', icon: '/nm/icon-192.png', tag: r.o.key };
			navigator.serviceWorker?.getRegistration().then((reg) => { if (reg) return reg.showNotification(r.o.todo.title, opts); new Notification(r.o.todo.title, opts); }).catch(() => {});
		}
	}

	snooze(minutes: number) {
		if (!this.ring) return;
		const at = localNow(undefined, new Date(Date.now() + minutes * 60_000));
		this.#snoozed.push({ at: `${at.date}T${at.time}`, ring: this.ring });
		this.ring = null;
		this.toast(`Diingatkan lagi ${minutes} menit lagi.`);
	}

	/** Ambil data terbaru saat kembali ke tab ini, misalnya setelah mengubah dari perangkat lain. */
	async refresh(force = false) {
		if (this.#pending || this.editing || (!force && Date.now() - this.#loadedAt < 60_000)) return;
		try {
			const b = await api<Bundle>('/api/state');
			if (!this.#pending) this.#take(b);
			this.offline = false;
		} catch (e) {
			if (e instanceof NetworkError) this.offline = true;
		}
	}

	// --------------------------------------------------------------- to-do

	async saveTodo(input: TodoInput, id?: string) {
		if (id) this.#take(await this.#write(() => api<Bundle>(`/api/todos/${id}`, 'PUT', input)));
		else {
			const t = await this.#write(() => api<Todo>('/api/todos', 'POST', input));
			this.todos = [...this.todos, t];
			sfx('burst');
			this.meet('appear', { todo: t, date: nextOccurrence(t, t.date) ?? t.date });
		}
		this.queueSync();
	}

	/** keepHistory: untuk tugas berulang, hentikan mulai hari ini tetapi simpan riwayatnya. */
	async removeTodo(todo: Todo, keepHistory = false) {
		try {
			if (keepHistory) {
				await this.#write(() => api(`/api/todos/${todo.id}?until=${addDays(this.now.date, -1)}`, 'DELETE'));
				this.todos = this.todos.map((t) => (t.id === todo.id ? { ...t, repeat: { ...t.repeat!, until: addDays(this.now.date, -1) } } : t));
				this.toast('Pengulangan dihentikan. Riwayat tetap ada.');
			} else {
				await this.#write(() => api(`/api/todos/${todo.id}`, 'DELETE'));
				this.todos = this.todos.filter((t) => t.id !== todo.id);
				this.toast('To-do dihapus.');
			}
			sfx('close');
			this.queueSync();
		} catch (e) {
			this.fail(e);
		}
	}

	#ids = (o: Occurrence) => (o.todo.subtasks.length ? o.todo.subtasks.map((s) => s.id) : [SELF]);

	async #setState(o: Occurrence, done: string[], status: Manual | null) {
		const key = stateKey(o.todo.id, o.occ);
		const before = this.states[key];
		const full = this.#ids(o).every((id) => done.includes(id)) && status === null;
		const next: OccState = { todoId: o.todo.id, occ: o.occ, done, status, completedAt: full ? (before?.completedAt ?? `${this.now.date}T${this.now.time}`) : null };
		const levelBefore = this.level;
		const { mon, rare: rareBefore } = this.mon(o);
		this.states = { ...this.states, [key]: next };
		this.#setQueue({ ...this.queued, [key]: next });
		if (full && !before?.completedAt) {
			sfx('done');
			this.meet(!rareBefore && this.rare(mon.id) ? 'rare' : 'catch', o);
			if (this.level > levelBefore) this.toast(`Naik ke level ${this.level}!`, 'win');
		}
		try {
			await this.#write(() => api(`/api/todos/${o.todo.id}/state`, 'PUT', next));
			this.#dequeue(key, next);
			this.offline = false;
			this.queueSync();
		} catch (e) {
			if (e instanceof NetworkError) {
				this.offline = true; // tetap di antrean, dikirim saat online
				return;
			}
			this.#dequeue(key, next);
			const { [key]: _, ...rest } = this.states;
			this.states = before ? { ...rest, [key]: before } : rest;
			this.fail(e);
		}
	}

	toggle(o: Occurrence, id: string, on: boolean) {
		sfx(on ? 'check' : 'uncheck');
		const now = this.states[stateKey(o.todo.id, o.occ)]?.done ?? [];
		return this.#setState(o, on ? [...now.filter((x) => x !== id), id] : now.filter((x) => x !== id), null);
	}

	/** Tugas terlewat dijadwalkan ulang ke hari ini, centangannya tetap. */
	async moveToday(o: Occurrence) {
		try {
			const { id, createdAt: _, ...t } = o.todo;
			if (this.states[stateKey(id, o.occ)]?.status) await this.#setState(o, o.doneIds, null);
			const open = t.deadline && t.deadline.time > this.now.time;
			await this.saveTodo({ ...t, date: this.now.date, deadline: open ? { offset: 0, time: t.deadline!.time } : null }, id);
			sfx('open');
			this.toast('Dipindahkan ke hari ini.');
		} catch (e) {
			this.fail(e);
		}
	}

	setStatus(o: Occurrence, status: Status) {
		const ids = this.#ids(o);
		const have = o.doneIds;
		if (status === 'done') return this.#setState(o, ids, null);
		if (status === 'todo') return this.#setState(o, [], null);
		if (status === 'progress') return this.#setState(o, have.length === ids.length ? have.slice(0, -1) : have, 'progress');
		return this.#setState(o, have, status);
	}

	// ------------------------------------------------------------ lainnya

	async saveSettings(patch: Partial<Settings>) {
		const before = this.user.settings;
		this.user.settings = { ...before, ...patch };
		setSound(this.user.settings.sound);
		try {
			await this.#write(() => api('/api/settings', 'PATCH', patch));
		} catch (e) {
			this.user.settings = before;
			this.fail(e);
		}
	}

	async saveCategory(c: Omit<Category, 'id'>, id?: string) {
		const saved = await this.#write(() => api<Category>(id ? `/api/categories/${id}` : '/api/categories', id ? 'PUT' : 'POST', c));
		this.categories = id ? this.categories.map((x) => (x.id === id ? saved : x)) : [...this.categories, saved];
		this.queueSync();
	}

	async removeCategory(id: string) {
		try {
			await this.#write(() => api(`/api/categories/${id}`, 'DELETE'));
			this.categories = this.categories.filter((c) => c.id !== id);
			this.todos = this.todos.map((t) => (t.categoryId === id ? { ...t, categoryId: null } : t));
			if (this.settings.defaultCategory === id) await this.saveSettings({ defaultCategory: null });
			this.queueSync();
		} catch (e) {
			this.fail(e);
		}
	}

	async saveProfile(name: string, avatar: number) {
		Object.assign(this.user, await this.#write(() => api('/api/account', 'PATCH', { name, avatar })));
		this.queueSync();
	}
	changePassword = (current: string, next: string) => api('/api/account', 'PUT', { current, next });
	deleteAccount = async (current: string) => {
		await api('/api/account', 'DELETE', { current });
		await forget(this.user.id);
	};

	async logout() {
		await this.flushSync();
		await this.#queue;
		if (this.waiting) await this.reconnect();
		if (this.waiting) throw new Error('Masih ada centangan yang belum terkirim. Sambungkan internet dulu, lalu coba lagi.');
		await push.disable().catch(() => {});
		await api('/api/logout', 'POST');
		await forget(this.user.id);
	}

	// -------------------------------------------------------- spreadsheet

	/** Kirim ke spreadsheet beberapa detik setelah perubahan terakhir. */
	queueSync() {
		if (!this.sheets) return;
		clearTimeout(this.#syncTimer);
		this.syncState = 'waiting';
		this.#syncTimer = setTimeout(() => void this.sync(), 4000);
	}

	async sync(): Promise<boolean> {
		clearTimeout(this.#syncTimer);
		this.syncState = 'busy';
		try {
			await this.#queue;
			const r = await api<{ syncedAt: string }>('/api/sync', 'POST', {});
			this.user.syncedAt = r.syncedAt;
			if ((this.syncState as string) === 'busy') this.syncState = 'idle';
			this.syncError = '';
			return true;
		} catch (e) {
			this.syncState = 'error';
			this.syncError = e instanceof Error ? e.message : 'Gagal menyinkronkan.';
			return false;
		}
	}

	/** Saat tab ditutup, kirim perubahan yang belum sempat disinkronkan. */
	async flushSync() {
		if (this.syncState !== 'waiting') return;
		clearTimeout(this.#syncTimer);
		this.syncState = 'idle';
		await fetch('/api/sync', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => {});
	}
}

const KEY = Symbol('app');
export const provideApp = (s: AppStore) => setContext(KEY, s);
export const useApp = () => getContext<AppStore>(KEY);
