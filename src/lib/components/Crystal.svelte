<script lang="ts">
	/** Kristal Segel: berputar, atau terbuka sekali. */
	import type { Kristal } from '#lib/makhluk.ts';
	let { kind = 'biasa', size = 32, act = 'putar' }: { kind?: Kristal; size?: number; act?: 'putar' | 'buka' | 'nyala' | 'diam' } = $props();
</script>

<span class="k {act}" aria-hidden="true" style="--z:{size}px;background-image:url(/nm/kristal/{kind}.webp)"></span>

<style>
	.k { display: block; flex: none; width: var(--z); height: var(--z); image-rendering: pixelated; background-repeat: no-repeat; background-size: calc(var(--z) * 12) var(--z); }
	.putar { animation: spin 0.9s steps(8) infinite; }
	.nyala { background-position-x: calc(var(--z) * -11); }
	.buka { animation: open 0.4s steps(3) both; }
	@keyframes spin { to { background-position-x: calc(var(--z) * -8); } }
	@keyframes open { from { background-position-x: calc(var(--z) * -8); } to { background-position-x: calc(var(--z) * -11); } }
</style>
