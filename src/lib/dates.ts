/** Semua tanggal adalah string setempat YYYY-MM-DD, jadi bebas masalah zona waktu. */

export const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));

const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

export const toMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => fromMs(toMs(d) + n * DAY);
export const diffDays = (a: string, b: string) => Math.round((toMs(a) - toMs(b)) / DAY);
export const weekday = (d: string) => new Date(toMs(d)).getUTCDay();
export const dayOfMonth = (d: string) => +d.slice(8, 10);
export const monthIndex = (d: string) => +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1;
export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
export const ymd = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;
export const startOfWeek = (d: string, first: 0 | 1 = 1) => addDays(d, -((weekday(d) - first + 7) % 7));

export function isDate(value: unknown): value is string {
	return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(toMs(value)) && fromMs(toMs(value)) === value;
}
export const isTime = (value: unknown): value is string => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export interface Now {
	date: string;
	time: string;
}

export function localNow(tz?: string, at = new Date()): Now {
	if (!tz) return { date: ymd(at.getFullYear(), at.getMonth(), at.getDate()), time: `${pad(at.getHours())}:${pad(at.getMinutes())}` };
	const p = Object.fromEntries(
		new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
			.formatToParts(at)
			.map((x) => [x.type, x.value])
	);
	return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Waktu setempat di zona tertentu menjadi milidetik sejak 1970 */
export function zonedMs(date: string, time: string, tz: string) {
	const want = Date.parse(`${date}T${time}:00Z`);
	let ms = want;
	for (let i = 0; i < 2; i++) {
		const got = localNow(tz, new Date(ms));
		ms += want - Date.parse(`${got.date}T${got.time}:00Z`);
	}
	return ms;
}

export const fmtLong = (d: string) => `${DAY_NAMES[weekday(d)]}, ${dayOfMonth(d)} ${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
export const fmtShort = (d: string) => `${dayOfMonth(d)} ${MONTHS_SHORT[+d.slice(5, 7) - 1]}`;

export function fmtRelative(d: string, today: string) {
	const n = diffDays(d, today);
	if (n === 0) return 'Hari ini';
	if (n === 1) return 'Besok';
	if (n === -1) return 'Kemarin';
	if (n > 1 && n < 7) return DAY_NAMES[weekday(d)];
	return `${DAY_SHORT[weekday(d)]}, ${fmtShort(d)}${d.slice(0, 4) !== today.slice(0, 4) ? ' ' + d.slice(0, 4) : ''}`;
}
