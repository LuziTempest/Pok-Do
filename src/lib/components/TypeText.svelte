<script lang="ts">
	import { untrack } from 'svelte';
	/** Teks yang muncul huruf demi huruf seperti kotak dialog game. */
	let { text, speed = 26, ondone }: { text: string; speed?: number; ondone?: () => void } = $props();
	let shown = $state(0);

	$effect(() => {
		const full = text.length;
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
		shown = still ? full : 0;
		if (still) return untrack(() => ondone?.());
		const id = setInterval(() => {
			shown++;
			if (shown >= full) {
				clearInterval(id);
				ondone?.();
			}
		}, speed);
		return () => clearInterval(id);
	});
</script>

<span class="sr">{text}</span><span class="box" aria-hidden="true"><span>{text.slice(0, shown)}</span><span class="rest">{text.slice(shown)}</span></span>

<style>
	.rest { visibility: hidden; }
</style>
