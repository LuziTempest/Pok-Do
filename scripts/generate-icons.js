// Mengambil ikon yang dipakai dari paket "pixelarticons" (MIT) menjadi src/lib/icons.ts
import { readFileSync, writeFileSync } from 'node:fs';
const names = `siren fire star warning-diamond book-open note leaf briefcase home heart shopping-cart:cart gamepad music money potion zap
circle play check check-double hourglass close menu list-box calendar user gear colors-swatch volume-3:volume volume-x logout login bell bell-ring repeat clock flag
plus minus pencil trash chevron-left chevron-right chevron-down chevron-up search filter arrow-down-wide-narrow:sort refresh download trophy shield crown sparkles
grid-3x3:grid label moon sun arrow-up arrow-down external-link undo info-box eye eye-off alarm-clock lock target chart-bar-big:chart`.split(/\s+/);
const out = names.map((n) => {
	const [file, key = file] = n.split(':');
	const svg = readFileSync(new URL(`../node_modules/pixelarticons/svg/${file}.svg`, import.meta.url), 'utf8');
	return `\t'${key}': '${[...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join('')}'`;
});
writeFileSync(new URL('../src/lib/icons.ts', import.meta.url), `// Dibuat oleh scripts/generate-icons.js. Ikon: pixelarticons (MIT).\nexport const ICONS: Record<string, string> = {\n${out.join(',\n')}\n};\n`);
