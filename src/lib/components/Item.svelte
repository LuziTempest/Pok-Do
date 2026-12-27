<script lang="ts">
	import { ITEM_AT } from '#lib/makhluk.ts';
	let { id, size = 32 }: { id: string; size?: number } = $props();
	const at = $derived(ITEM_AT.get(id) ?? { x: 0, y: 0 });
	const s = $derived(size / 32);
</script>

<span aria-hidden="true" style="width:{size}px;height:{size}px;background-size:{256 * s}px {160 * s}px;background-position:{-at.x * s}px {-at.y * s}px"></span>

<style>
	span { display: block; flex: none; image-rendering: pixelated; background: url(/nm/item.webp) no-repeat; }
</style>
