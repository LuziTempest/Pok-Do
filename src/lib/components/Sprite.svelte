<script lang="ts">
	/** Menampilkan satu kotak dari lembar sprite di static/sprites. `play` memutar beberapa kotak bergantian. */
	const SHEETS = { orb: 8, dodo: 4, avatars: 6 } as const;
	let { sheet, frame = 0, size = 64, play, speed = 0.8, label }: { sheet: keyof typeof SHEETS; frame?: number; size?: number; play?: number; speed?: number; label?: string } = $props();
	const count = $derived(SHEETS[sheet]);
</script>

<span
 class={['sprite', { play }]} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}
	style="width:{size}px;height:{size}px;background-image:url(/sprites/{sheet}.png);background-size:{size * count}px {size}px;--from:{-frame * size}px;--to:{-(play ?? 0) * size}px;--n:{play ?? 1};--speed:{speed}s"
></span>

<style>
	.sprite { display: block; flex: none; image-rendering: pixelated; background-repeat: no-repeat; background-position: var(--from) 0; }
	.play { animation: play var(--speed) steps(var(--n)) infinite; }
	@keyframes play { from { background-position: 0 0; } to { background-position: var(--to) 0; } }
</style>
