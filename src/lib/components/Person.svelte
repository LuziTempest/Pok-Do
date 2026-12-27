<script lang="ts">
	/** Karakter orang: `head` untuk foto wajah, tanpa itu tampil sebadan. */
	import { ORANG } from '#lib/makhluk.ts';
	let { who, size = 96, head = false, act = 'diam', label }: { who: number | string; size?: number; head?: boolean; act?: 'diam' | 'sorak' | 'lempar'; label?: string } = $props();
	const o = $derived(typeof who === 'string' ? ORANG.find((x) => x.id === who)! : (ORANG[who] ?? ORANG[0]));
	const s = $derived(size / 38);
</script>

{#if head}
	<span class="p" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'} style="width:{size}px;height:{size}px;background-image:url(/nm/orang/{o.id}.webp);background-size:{768 * s}px {192 * s}px;background-position:{-o.head[0] * s}px {-o.head[1] * s}px"></span>
{:else}
	<span class="p {act}" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'} style="--z:{size}px;width:{size}px;height:{size}px;background-image:url(/nm/orang/{o.id}.webp);background-size:{size * 8}px {size * 2}px"></span>
{/if}

<style>
	.p { display: block; flex: none; image-rendering: pixelated; background-repeat: no-repeat; }
	.diam { animation: idle 1.1s steps(2) infinite; }
	.lempar { animation: throw 1s steps(5) both; }
	.sorak { animation: cheer 0.7s steps(1) infinite; }
	@keyframes idle { from { background-position-x: 0; } to { background-position-x: calc(var(--z) * -2); } }
	@keyframes throw { from { background-position-x: calc(var(--z) * -2); } to { background-position-x: calc(var(--z) * -7); } }
	@keyframes cheer { from { background-position-x: calc(var(--z) * -7); } 50% { background-position-x: 0; } }
</style>
