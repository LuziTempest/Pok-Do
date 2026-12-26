<script lang="ts">
	/** Jam bundar 24 jam: geser jarum atau ketuk angka. Lingkar luar 1 sampai 12, lingkar dalam 13 sampai 00. */
	import { untrack } from 'svelte';
	import { sfx } from '#lib/sfx.ts';
	import Modal from './Modal.svelte';
	import Icon from './Icon.svelte';

	let { title, value, onpick, onclose }: { title: string; value: string; onpick: (v: string) => void; onclose: () => void } = $props();
	let hour = $state(untrack(() => +value.slice(0, 2)));
	let minute = $state(untrack(() => +value.slice(3)));
	let mode = $state<'hour' | 'minute'>('hour');
	let dragging = false;

	const pad = (n: number) => String(n).padStart(2, '0');
	const at = (turn: number, r: number) => ({ x: 120 + Math.sin(turn * Math.PI * 2) * r, y: 120 - Math.cos(turn * Math.PI * 2) * r });
	const inner = $derived(hour === 0 || hour > 12);
	const hourTurn = $derived((hour % 12) / 12);
	const tip = $derived(mode === 'hour' ? at(hourTurn, inner ? 58 : 90) : at(minute / 60, 90));
	const other = $derived(mode === 'hour' ? at(minute / 60, 74) : at((hour % 12) / 12 + minute / 720, 48));
	const part = $derived(hour < 4 ? 'dini hari' : hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam');

	function aim(e: PointerEvent) {
		const box = (e.currentTarget as SVGElement).getBoundingClientRect();
		const x = ((e.clientX - box.left) / box.width) * 240 - 120;
		const y = ((e.clientY - box.top) / box.height) * 240 - 120;
		const turn = (Math.atan2(x, -y) / (Math.PI * 2) + 1) % 1;
		if (mode === 'hour') {
			const h12 = Math.round(turn * 12) % 12;
			const next = Math.hypot(x, y) < 74 ? (h12 === 0 ? 0 : h12 + 12) : h12 === 0 ? 12 : h12;
			if (next !== hour) sfx('tap');
			hour = next;
		} else {
			const next = Math.round(turn * 60) % 60;
			if (next !== minute && next % 5 === 0) sfx('tap');
			minute = next;
		}
	}
	function down(e: PointerEvent) {
		dragging = true;
		(e.currentTarget as SVGElement).setPointerCapture(e.pointerId);
		aim(e);
	}
	function up() {
		if (dragging && mode === 'hour') mode = 'minute';
		dragging = false;
	}
	const step = (n: number) => (mode === 'hour' ? (hour = (hour + n + 24) % 24) : (minute = (minute + n + 60) % 60));
	function key(e: KeyboardEvent) {
		const n = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key];
		if (!n) return;
		e.preventDefault();
		step(n);
	}
</script>

<Modal {title} {onclose} width={360}>
	<div class="wrap">
		<div class="digital" aria-live="polite">
			<button class={{ on: mode === 'hour' }} type="button" aria-label="Atur jam, sekarang {pad(hour)}" onclick={() => (mode = 'hour')}>{pad(hour)}</button><span>:</span><button class={{ on: mode === 'minute' }} type="button" aria-label="Atur menit, sekarang {pad(minute)}" onclick={() => (mode = 'minute')}>{pad(minute)}</button>
			<em>{part}</em>
		</div>

		<svg viewBox="0 0 240 240" role="slider" tabindex="0" aria-label={mode === 'hour' ? 'Jam' : 'Menit'} aria-valuemin="0" aria-valuemax={mode === 'hour' ? 23 : 59} aria-valuenow={mode === 'hour' ? hour : minute} onpointerdown={down} onpointermove={(e) => dragging && aim(e)} onpointerup={up} onpointercancel={() => (dragging = false)} onkeydown={key}>
			<g shape-rendering="crispEdges">
				<circle cx="120" cy="120" r="118" fill="var(--edge, #2b2d42)" />
				<circle cx="120" cy="120" r="114" fill="var(--gold)" />
				<circle cx="120" cy="120" r="107" fill="var(--edge, #2b2d42)" />
				<circle cx="120" cy="120" r="104" fill="var(--paper)" />
				{#if mode === 'hour'}<circle cx="120" cy="120" r="74" fill="var(--paper-2)" />{/if}
				<line x1="120" y1="120" x2={other.x} y2={other.y} stroke="var(--line)" stroke-width="6" />
				<line x1="120" y1="120" x2={tip.x} y2={tip.y} stroke="var(--st-missed)" stroke-width="5" />
				<circle cx={tip.x} cy={tip.y} r="16" fill="var(--st-missed)" />
				<circle cx="120" cy="120" r="8" fill="var(--edge, #2b2d42)" /><circle cx="120" cy="120" r="4" fill="var(--gold)" />
			</g>
			{#if mode === 'hour'}
				{#each { length: 12 } as _, i}
					{const a = $derived(at(i / 12, 90))}{const b = $derived(at(i / 12, 58))}
					<text class={{ sel: hour === (i || 12) }} x={a.x} y={a.y}>{i || 12}</text>
					<text class={['small', { sel: hour === (i ? i + 12 : 0) }]} x={b.x} y={b.y}>{i ? i + 12 : '00'}</text>
				{/each}
			{:else}
				{#each { length: 12 } as _, i}
					{const a = $derived(at(i / 12, 90))}
					<text class={{ sel: Math.min(Math.abs(minute - i * 5), 60 - Math.abs(minute - i * 5)) < 2 }} x={a.x} y={a.y}>{pad(i * 5)}</text>
				{/each}
			{/if}
		</svg>

		<div class="step">
			<button type="button" class="btn small square" aria-label="Kurangi {mode === 'hour' ? 'jam' : 'menit'}" onclick={() => step(-1)}><Icon name="minus" /></button>
			<span class="muted">{mode === 'hour' ? 'Geser jarum jam' : 'Geser jarum menit'}</span>
			<button type="button" class="btn small square" aria-label="Tambah {mode === 'hour' ? 'jam' : 'menit'}" onclick={() => step(1)}><Icon name="plus" /></button>
		</div>
		<div class="row">
			<button type="button" class="btn" onclick={onclose}>Batal</button>
			<button type="button" class="btn primary" onclick={() => { sfx('check'); onpick(`${pad(hour)}:${pad(minute)}`); }}>Pakai {pad(hour)}:{pad(minute)}</button>
		</div>
	</div>
</Modal>

<style>
	.wrap { display: grid; gap: 14px; justify-items: center; }
	.digital { display: flex; align-items: center; gap: 4px; font: 400 1.75rem var(--display); }
	.digital button { padding: 8px 6px 5px; }
	.digital .on { background: var(--gold-soft); box-shadow: 0 4px 0 var(--gold); }
	.digital em { font: 600 1rem var(--body); margin-left: 8px; color: var(--ink-soft); }
	svg { width: min(264px, 74vw); touch-action: none; cursor: grab; user-select: none; }
	svg:focus { outline: none; }
	svg:focus-visible { outline: 3px solid var(--gold); outline-offset: 2px; }
	svg:active { cursor: grabbing; }
	text { fill: var(--ink); font: 700 17px var(--body); text-anchor: middle; dominant-baseline: central; pointer-events: none; }
	.small { font-size: 14px; fill: var(--ink-soft); }
	text.sel { fill: #fff; }
	:global([data-theme='malam']) text.sel { fill: #10142a; }
	.step { display: flex; align-items: center; gap: 12px; }
	.row { display: grid; grid-template-columns: 1fr 1.5fr; gap: 8px; width: 100%; }
</style>
