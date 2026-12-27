export type RepeatKind = 'daily' | 'weekly' | 'monthly' | 'weekdays' | 'weekend' | 'custom';

export interface Repeat {
	kind: RepeatKind;
	/** Hanya dipakai saat kind = custom */
	interval: number;
	unit: 'day' | 'week' | 'month';
	/** 0 = Minggu ... 6 = Sabtu, dipakai saat unit = week */
	days: number[];
	/** Tanggal terakhir (termasuk), atau null bila tanpa akhir */
	until: string | null;
	/** Tanggal patokan untuk bulanan, supaya tanggal 31 tidak bergeser */
	dom: number | null;
}

export interface Subtask {
	id: string;
	title: string;
}

export interface Todo {
	id: string;
	title: string;
	notes: string;
	categoryId: string | null;
	subtasks: Subtask[];
	/** YYYY-MM-DD */
	date: string;
	/** offset = jarak hari dari `date` */
	deadline: { offset: number; time: string } | null;
	repeat: Repeat | null;
	/** Daftar jam HH:MM pada hari itu */
	reminders: string[];
	/** Makhluk pilihan sendiri, atau null supaya otomatis dari kategori */
	creature: string | null;
	createdAt: string;
}

export type TodoInput = Omit<Todo, 'id' | 'createdAt'>;

export type Manual = 'done' | 'progress' | 'missed' | 'cancelled';
export type Status = 'todo' | Manual;

export interface OccState {
	todoId: string;
	/** 'single' untuk tugas sekali, atau tanggal YYYY-MM-DD untuk tugas berulang */
	occ: string;
	done: string[];
	status: Manual | null;
	/** Waktu setempat YYYY-MM-DDTHH:MM */
	completedAt: string | null;
}

export type Group = 'prev' | 'today' | 'next';

export interface Occurrence {
	key: string;
	occ: string;
	todo: Todo;
	date: string;
	end: string;
	/** Batas waktu setempat YYYY-MM-DDTHH:MM */
	deadlineAt: string | null;
	doneIds: string[];
	done: number;
	total: number;
	manual: Manual | null;
	status: Status;
	completedAt: string | null;
	group: Group;
}

export interface Category {
	id: string;
	name: string;
	color: string;
	icon: string;
	/** 1 (rendah) sampai 5 (paling mendesak), dipakai untuk pengurutan */
	level: number;
}

export type SortKey = 'priority' | 'deadline' | 'date' | 'title' | 'progress' | 'newest';
export type ThemeKey = 'bara' | 'zamrud' | 'samudra' | 'senja' | 'malam';

export interface Settings {
	theme: ThemeKey;
	sound: boolean;
	motion: boolean;
	weekStart: 0 | 1;
	sort: SortKey;
	defaultCategory: string | null;
	transition: 'random' | 'waves' | 'spiral' | 'blinds';
	/** Tampilkan desa di halaman Tugas */
	village: boolean;
	/** Tampilkan penjaga tanggal di kalender */
	calendarMon: boolean;
	/** Makhluk yang dipilih untuk tampil di desa; kosong berarti otomatis */
	team: string[];
	/** Tampilkan baris pencarian dan saringan */
	tools: boolean;
	/** Daftar yang sedang disembunyikan di halaman Tugas */
	hidden: Group[];
	notify: boolean;
	tz: string;
}

export interface SessionUser {
	id: string;
	name: string;
	email: string;
	avatar: number;
	settings: Settings;
	createdAt: string;
	syncedAt: string | null;
}
