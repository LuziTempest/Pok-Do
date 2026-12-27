import type { Category, Settings, ThemeKey } from './types.ts';

export const DEFAULT_SETTINGS: Settings = {
	theme: 'zamrud', sound: true, motion: true, weekStart: 1, sort: 'priority',
	defaultCategory: null, transition: 'random', village: true, calendarMon: true, team: [], tools: true, hidden: [], notify: false, tz: 'Asia/Jakarta'
};

export const THEMES: { key: ThemeKey; name: string; swatch: [string, string, string] }[] = [
	{ key: 'zamrud', name: 'Zamrud', swatch: ['#5fae62', '#1f7a4d', '#f0a020'] },
	{ key: 'bara', name: 'Merah Bara', swatch: ['#e08a5a', '#b8372e', '#f0a020'] },
	{ key: 'samudra', name: 'Samudra', swatch: ['#5aa7d8', '#23579c', '#f0a020'] },
	{ key: 'senja', name: 'Senja', swatch: ['#b58ad0', '#6d478f', '#f28f3b'] },
	{ key: 'malam', name: 'Malam', swatch: ['#26304f', '#8ea3e6', '#ffc94d'] }
];

export const DEFAULT_CATEGORIES: Omit<Category, 'id'>[] = [
	{ name: 'Darurat', color: '#b3261e', icon: 'siren', level: 5 },
	{ name: 'Mendesak', color: '#c2500a', icon: 'fire', level: 4 },
	{ name: 'Prioritas', color: '#8a5a00', icon: 'star', level: 4 },
	{ name: 'Penting', color: '#7a3fb0', icon: 'warning-diamond', level: 3 },
	{ name: 'Tugas', color: '#1f5fae', icon: 'book-open', level: 3 },
	{ name: 'Biasa Saja', color: '#4d5a66', icon: 'note', level: 2 },
	{ name: 'Santai', color: '#1c7a4a', icon: 'leaf', level: 1 }
];

export const CATEGORY_COLORS = ['#b3261e', '#c2500a', '#8a5a00', '#1c7a4a', '#0f7276', '#1f5fae', '#4b4fb8', '#7a3fb0', '#a8327a', '#4d5a66'];
export const CATEGORY_ICONS = ['siren', 'fire', 'star', 'warning-diamond', 'book-open', 'note', 'leaf', 'briefcase', 'home', 'heart', 'cart', 'gamepad', 'music', 'money', 'potion', 'zap'];
export const LEVEL_LABEL = ['', 'Rendah', 'Normal', 'Tinggi', 'Mendesak', 'Darurat'];
export const AVATAR_COUNT = 8;
