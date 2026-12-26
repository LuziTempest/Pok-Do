<script lang="ts">
	/** Satu makhluk dari creatures.png. `shadow` menampilkan siluet saja. */
	let { row, grown = false, size = 80, play = true, shadow = false, flip = false, label }: { row: number; grown?: boolean; size?: number; play?: boolean; shadow?: boolean; flip?: boolean; label?: string } = $props();
	const from = $derived(grown ? 2 : 0);
</script>

<span
	class={['creature', { play, shadow, flip }]} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}
	style="width:{size}px;height:{size}px;background-size:{size * 4}px {size * 8}px;--x:{-from * size}px;--x2:{-(from + 2) * size}px;--y:{-row * size}px;animation-delay:{-(row % 4) * 0.17}s"
></span>

<style>
	.creature { display: block; flex: none; background: url(/sprites/creatures.png) var(--x) var(--y) no-repeat; image-rendering: pixelated; }
	.play { animation: idle 0.95s steps(2) infinite; }
	.shadow { filter: brightness(0) opacity(0.32); }
	:global([data-theme='malam']) .shadow { filter: brightness(0) invert(1) opacity(0.22); }
	.flip { transform: scaleX(-1); }
	@keyframes idle { from { background-position: var(--x) var(--y); } to { background-position: var(--x2) var(--y); } }
</style>
