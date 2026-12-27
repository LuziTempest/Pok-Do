<script lang="ts">
	/** Efek elemen yang diputar satu kali. */
	import type { Elemen } from '#lib/makhluk.ts';
	let { elemen, size = 128, delay = 0 }: { elemen: Elemen; size?: number; delay?: number } = $props();
</script>

<span aria-hidden="true" style="--z:{size}px;animation-delay:{delay}s;background-image:url(/nm/efek/{elemen.toLowerCase()}.webp)"></span>

<style>
	span { display: block; width: var(--z); height: var(--z); image-rendering: pixelated; background-size: calc(var(--z) * 8) var(--z); background-repeat: no-repeat; background-position-x: calc(var(--z) * 2); animation: play 0.7s steps(8) both; pointer-events: none; }
	@keyframes play { from { background-position-x: 0; } to { background-position-x: calc(var(--z) * -8); } }
</style>
