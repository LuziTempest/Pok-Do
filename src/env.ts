import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value?.trim() || undefined;

/** Semua variabel bersifat opsional supaya `npm run dev` langsung jalan. */
export const variables = defineEnvVars({
	DATABASE_URL: { schema: optional, description: 'Alamat Postgres (Neon, Supabase, dll.)' },
	POSTGRES_URL: { schema: optional, description: 'Cadangan bila DATABASE_URL tidak ada' },
	VERCEL: { schema: optional, description: 'Diisi otomatis oleh Vercel' },
	SHEETS_WEBHOOK_URL: { schema: optional, description: 'URL Web App dari Google Apps Script' },
	SHEETS_WEBHOOK_SECRET: { schema: optional, description: 'Kata rahasia yang sama dengan di Apps Script' }
});
