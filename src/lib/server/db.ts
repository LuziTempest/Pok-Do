import { mkdirSync } from 'node:fs';
import { DATABASE_URL, POSTGRES_URL, VERCEL } from '$app/env/private';

type Row = Record<string, any>;
interface Driver {
	query(text: string, params?: unknown[]): Promise<Row[]>;
	/** Beberapa perintah sekaligus, tanpa parameter */
	exec(text: string): Promise<unknown>;
}

const SCHEMA = `
BEGIN;
SELECT pg_advisory_xact_lock(727021);
CREATE TABLE IF NOT EXISTS users (
	id text PRIMARY KEY,
	email text NOT NULL UNIQUE,
	name text NOT NULL,
	pass_hash text NOT NULL,
	avatar int NOT NULL DEFAULT 0,
	settings jsonb NOT NULL DEFAULT '{}',
	synced_at timestamptz,
	created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
	id text PRIMARY KEY,
	user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS categories (
	id text PRIMARY KEY,
	user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	name text NOT NULL,
	color text NOT NULL,
	icon text NOT NULL,
	level int NOT NULL DEFAULT 2,
	position int NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS todos (
	id text PRIMARY KEY,
	user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	category_id text REFERENCES categories(id) ON DELETE SET NULL,
	title text NOT NULL,
	notes text NOT NULL DEFAULT '',
	subtasks jsonb NOT NULL DEFAULT '[]',
	date text NOT NULL,
	deadline jsonb,
	repeat jsonb,
	reminders jsonb NOT NULL DEFAULT '[]',
	created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS todo_states (
	todo_id text NOT NULL REFERENCES todos(id) ON DELETE CASCADE,
	occ text NOT NULL,
	done jsonb NOT NULL DEFAULT '[]',
	status text,
	completed_at text,
	PRIMARY KEY (todo_id, occ)
);
CREATE TABLE IF NOT EXISTS throttles (
	key text PRIMARY KEY,
	hits int NOT NULL,
	reset_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS app_config (key text PRIMARY KEY, value text NOT NULL);
CREATE TABLE IF NOT EXISTS push_subs (
	endpoint text PRIMARY KEY,
	user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	p256dh text NOT NULL,
	auth text NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS push_log (key text PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS push_subs_user ON push_subs(user_id);
ALTER TABLE todos ADD COLUMN IF NOT EXISTS creature text;
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS categories_user ON categories(user_id);
CREATE INDEX IF NOT EXISTS todos_user ON todos(user_id);
COMMIT;
`;

async function connect(): Promise<Driver> {
	const url = DATABASE_URL ?? POSTGRES_URL;
	if (url) {
		const { default: pg } = await import('pg');
		const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
		pool.on('error', (e) => console.error('[db] koneksi menganggur terputus:', e.message));
		if (VERCEL) (await import('@vercel/functions')).attachDatabasePool(pool);
		return {
			query: async (text, params) => (await pool.query(text, params as any[])).rows,
			exec: async (text) => {
				const c = await pool.connect();
				try {
					await c.query(text);
				} catch (e) {
					await c.query('ROLLBACK').catch(() => {});
					throw e;
				} finally {
					c.release();
				}
			}
		};
	}
	if (VERCEL) throw new Error('DATABASE_URL belum diisi. Hubungkan database Neon di dashboard Vercel (lihat README).');

	// Mode lokal: Postgres mini yang tersimpan di folder .data, tanpa instalasi apa pun.
	const { PGlite } = await import('@electric-sql/pglite');
	mkdirSync('.data', { recursive: true });
	const lite = await PGlite.create('.data/pokedo');
	return {
		query: async (text, params) => (await lite.query(text, params as any[])).rows as Row[],
		exec: (text) => lite.exec(text)
	};
}

// Disimpan di globalThis supaya hot reload tidak membuka database lokal dua kali.
const store = globalThis as unknown as { __pokedoDb?: Promise<Driver> };

function driver(): Promise<Driver> {
	store.__pokedoDb ??= connect()
		.then(async (d) => {
			await d.exec(SCHEMA);
			return d;
		})
		.catch((e) => {
			store.__pokedoDb = undefined; // coba lagi di permintaan berikutnya
			throw e;
		});
	return store.__pokedoDb;
}

export async function sql<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
	return (await (await driver()).query(text, params)) as T[];
}
