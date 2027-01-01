import { describe, expect, it } from 'vitest';
import { buildOccurrence, expand, mainList, nextOccurrence, occursOn, stateKey } from '../src/lib/engine.ts';
import { remindersOn } from '../src/lib/reminders.ts';
import { isDate, localNow, zonedMs } from '../src/lib/dates.ts';
import type { OccState, Repeat, Todo } from '../src/lib/types.ts';

const now = { date: '2026-12-27', time: '10:00' }; // hari Minggu
const rep = (r: Partial<Repeat>): Repeat => ({ kind: 'daily', interval: 1, unit: 'week', days: [], until: null, dom: null, ...r });
const todo = (t: Partial<Todo> = {}): Todo => ({
	id: 'a', title: 'A', notes: '', categoryId: null, date: now.date, deadline: null, repeat: null, reminders: [], creature: null, createdAt: '',
	subtasks: ['x', 'y', 'z'].map((id) => ({ id, title: id })), ...t
});
const st = (done: string[], extra: Partial<OccState> = {}): OccState => ({ todoId: 'a', occ: 'single', done, status: null, completedAt: null, ...extra });
const status = (t: Todo, s?: OccState, n = now) => buildOccurrence(t, t.date, s, n).status;

describe('status otomatis', () => {
	it('0/3, 1/3, 3/3', () => {
		const o = buildOccurrence(todo(), now.date, undefined, now);
		expect([o.done, o.total, o.status]).toEqual([0, 3, 'todo']);
		expect(status(todo(), st(['x']))).toBe('progress');
		expect(status(todo(), st(['x', 'y', 'z']))).toBe('done');
	});
	it('lewat deadline jadi terlewat, tepat di jamnya belum', () => {
		const t = todo({ deadline: { offset: 0, time: '10:00' } });
		expect(status(t, st(['x']))).toBe('progress');
		expect(status(t, st(['x']), { ...now, time: '10:01' })).toBe('missed');
		expect(status(t, st(['x', 'y', 'z']), { ...now, time: '10:01' })).toBe('done');
		expect(status(t, st([], { status: 'cancelled' }), { ...now, time: '11:00' })).toBe('cancelled');
		expect(status(t, st([], { status: 'progress' }), { ...now, time: '11:00' })).toBe('missed');
	});
	it('centangan subtugas yang sudah dihapus tidak dihitung', () => {
		expect(buildOccurrence(todo(), now.date, st(['x', 'hilang']), now).done).toBe(1);
	});
	it('tanpa subtugas cukup satu centang', () => {
		const t = todo({ subtasks: [] });
		expect(buildOccurrence(t, t.date, st(['*']), now)).toMatchObject({ done: 1, total: 1, status: 'done' });
	});
});

describe('kelompok', () => {
	const group = (t: Todo, s?: OccState) => buildOccurrence(t, t.date, s, now).group;
	it('tanpa deadline: hari berganti langsung terlewat', () => {
		const t = todo({ date: '2026-12-27' });
		const at = (date: string, time: string, s?: OccState) => buildOccurrence(t, t.date, s, { date, time });
		expect(at('2026-12-27', '23:59')).toMatchObject({ status: 'todo', group: 'today' });
		expect(at('2026-12-28', '00:00')).toMatchObject({ status: 'missed', group: 'prev' });
		expect(at('2026-12-28', '00:00', st(['x']))).toMatchObject({ status: 'missed', group: 'prev', done: 1 });
		expect(at('2026-12-28', '00:00', st(['x', 'y', 'z'], { completedAt: '2026-12-27T20:00' }))).toMatchObject({ status: 'done', group: 'prev' });
	});
	it('rentang yang masih berjalan ada di hari ini', () => expect(group(todo({ date: '2026-12-25', deadline: { offset: 5, time: '12:00' } }))).toBe('today'));
	it('terlewat masuk sebelumnya', () => expect(group(todo({ deadline: { offset: 0, time: '09:00' } }))).toBe('prev'));
	it('selesai hari ini masih tampil, selesai kemarin pindah', () => {
		const all = ['x', 'y', 'z'];
		expect(group(todo(), st(all, { completedAt: '2026-12-27T08:00' }))).toBe('today');
		expect(group(todo({ date: '2026-12-26' }), st(all, { completedAt: '2026-12-26T08:00' }))).toBe('prev');
	});
	it('besok masuk akan datang', () => expect(group(todo({ date: '2026-12-28' }))).toBe('next'));
});

describe('pengulangan', () => {
	const days = (t: Todo, from: string, to: string) => expand([t], {}, from, to, now).map((o) => o.date.slice(5));
	it('hari kerja dan akhir pekan', () => {
		expect(days(todo({ date: '2026-12-26', repeat: rep({ kind: 'weekdays' }) }), '2026-12-26', '2027-01-04')).toEqual(['12-28', '12-29', '12-30', '12-31', '01-01', '01-04']);
		expect(days(todo({ date: '2026-12-21', repeat: rep({ kind: 'weekend' }) }), '2026-12-21', '2027-01-03')).toEqual(['12-26', '12-27', '01-02', '01-03']);
	});
	it('bulanan tanggal 31 menyesuaikan akhir bulan', () => {
		expect(days(todo({ date: '2026-12-31', repeat: rep({ kind: 'monthly' }) }), '2026-12-01', '2027-04-30')).toEqual(['12-31', '01-31', '02-28', '03-31', '04-30']);
	});
	it('custom: tiap 2 minggu Senin dan Kamis', () => {
		const t = todo({ date: '2026-12-21', repeat: rep({ kind: 'custom', unit: 'week', interval: 2, days: [1, 4] }) });
		expect(days(t, '2026-12-01', '2027-01-10')).toEqual(['12-21', '12-24', '01-04', '01-07']);
	});
	it('custom: tiap 3 hari dan tiap 2 bulan', () => {
		expect(days(todo({ date: '2026-12-01', repeat: rep({ kind: 'custom', unit: 'day', interval: 3 }) }), '2026-12-01', '2026-12-10')).toEqual(['12-01', '12-04', '12-07', '12-10']);
		expect(days(todo({ date: '2026-12-05', repeat: rep({ kind: 'custom', unit: 'month', interval: 2 }) }), '2026-12-01', '2027-04-30')).toEqual(['12-05', '02-05', '04-05']);
	});
	it('berhenti di tanggal akhir', () => {
		const t = todo({ date: '2026-12-20', repeat: rep({ until: '2026-12-22' }) });
		expect(occursOn(t, '2026-12-22')).toBe(true);
		expect(nextOccurrence(t, '2026-12-23')).toBeNull();
	});
	it('hari kemarin yang tidak selesai menjadi terlewat, dan hanya satu jadwal berikutnya', () => {
		const t = todo({ date: '2026-12-25', repeat: rep({}) });
		const s = { [stateKey('a', '2026-12-25')]: st(['x', 'y', 'z'], { occ: '2026-12-25', completedAt: '2026-12-25T09:00' }) };
		expect(mainList([t], s, now).map((o) => [o.date.slice(8), o.status, o.group])).toEqual([
			['25', 'done', 'prev'], ['26', 'missed', 'prev'], ['27', 'todo', 'today'], ['28', 'todo', 'next']
		]);
	});
});

it('tanggal', () => {
	expect(isDate('2026-02-30')).toBe(false);
	expect(isDate('2028-02-29')).toBe(true);
	expect(localNow('Asia/Jakarta', new Date('2026-12-26T18:02:00Z'))).toEqual({ date: '2026-12-27', time: '01:02' });
});

it('pengingat hanya untuk yang belum selesai di harinya', () => {
	const r = todo({ reminders: ['07:00', '20:00'], deadline: { offset: 0, time: '12:00' } });
	expect(remindersOn([r], {}, '2026-12-27').map((x) => x.time)).toEqual(['07:00']);
	expect(remindersOn([r], {}, '2026-12-28')).toEqual([]);
	expect(remindersOn([r], { [stateKey('a', 'single')]: st(['x', 'y', 'z'], { completedAt: '2026-12-27T06:00' }) }, '2026-12-27')).toEqual([]);
	expect(new Date(zonedMs('2026-12-27', '01:02', 'Asia/Jakarta')).toISOString()).toBe('2026-12-26T18:02:00.000Z');
	expect(new Date(zonedMs('2026-07-01', '09:00', 'America/New_York')).toISOString()).toBe('2026-07-01T13:00:00.000Z');
});
