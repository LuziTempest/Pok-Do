import { fail } from '@sveltejs/kit';
import { allowAttempt, createSession, endSession, login, register } from '#lib/server/auth.ts';
import { avatarOf, isZone } from '#lib/server/validate.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({
	user: locals.user && { name: locals.user.name, avatar: locals.user.avatar, sound: locals.user.settings.sound, motion: locals.user.settings.motion, transition: locals.user.settings.transition }
});

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v : '');

export const actions: Actions = {
	login: async ({ request, cookies, url, getClientAddress }) => {
		const f = await request.formData();
		const email = str(f.get('email')).trim().toLowerCase();
		const password = str(f.get('password'));
		if (!email || !password) return fail(400, { mode: 'login', email, message: 'Email dan kata sandi wajib diisi.' });
		if (!(await allowAttempt(`login:${email}:${getClientAddress()}`, 8, 10))) return fail(429, { mode: 'login', email, message: 'Terlalu banyak percobaan. Tunggu 10 menit, lalu coba lagi.' });
		const id = password.length <= 200 ? await login(email, password) : null;
		if (!id) return fail(400, { mode: 'login', email, message: 'Email atau kata sandi salah.' });
		await createSession(id, cookies, url.protocol === 'https:');
		return { ok: true };
	},
	register: async ({ request, cookies, url, getClientAddress }) => {
		const f = await request.formData();
		const name = str(f.get('name')).trim();
		const email = str(f.get('email')).trim().toLowerCase();
		const password = str(f.get('password'));
		const tz = f.get('tz');
		const no = (message: string, status = 400) => fail(status, { mode: 'register', email, name, message });
		if (!name || name.length > 24) return no('Nama wajib diisi, maksimal 24 huruf.');
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return no('Format email belum benar.');
		if (password.length < 8 || password.length > 200) return no('Kata sandi minimal 8 huruf.');
		if (!(await allowAttempt(`register:${getClientAddress()}`, 10, 60))) return no('Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti.', 429);
		const id = await register(name, email, password, avatarOf(f.get('avatar')), isZone(tz) ? tz : 'Asia/Jakarta');
		if (!id) return no('Email ini sudah terdaftar. Silakan masuk.');
		await createSession(id, cookies, url.protocol === 'https:');
		return { ok: true };
	},
	logout: async ({ cookies }) => {
		await endSession(cookies);
		return { out: true };
	}
};
