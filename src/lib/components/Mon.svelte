<script lang="ts">
	/** Satu makhluk yang bergerak. `act`: diam, serang, atau kena. */
	import { sheetOf } from '#lib/makhluk.ts';
	let { id, rare = false, size = 96, act = 'diam', play = true, back = false, flip = false, label }: { id: string; rare?: boolean; size?: number; act?: 'diam' | 'serang' | 'kena'; play?: boolean; back?: boolean; flip?: boolean; label?: string } = $props();
	// Tiap makhluk mulai dari ketukan berbeda supaya tidak bergerak serempak.
	const delay = $derived(-((+id.slice(0, 2) * 7) % 10) / 10);
</script>

<span
	class={['mon', act, { play, flip, soft: size < 96 }]} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}
	style="--z:{size}px;--row:{back ? 1 : 0};background-image:url({sheetOf(id, rare)});animation-delay:{act === 'diam' ? delay : 0}s"
></span>

<style>
	.mon { --k: 0; --n: 4; display: block; flex: none; width: var(--z); height: var(--z); image-rendering: pixelated; background-repeat: no-repeat; background-size: calc(var(--z) * 8) calc(var(--z) * 2); background-position: calc(var(--k) * var(--z) * -1) calc(var(--row) * var(--z) * -1); }
	.soft { image-rendering: auto; }
	.serang { --k: 4; --n: 3; }
	.kena { --k: 7; --n: 1; }
	.play { animation: frames 0.8s steps(var(--n)) infinite; }
	.play.serang { animation-duration: 0.6s; }
	.flip { transform: scaleX(-1); }
	@keyframes frames { from { background-position-x: calc(var(--k) * var(--z) * -1); } to { background-position-x: calc((var(--k) + var(--n)) * var(--z) * -1); } }
</style>
