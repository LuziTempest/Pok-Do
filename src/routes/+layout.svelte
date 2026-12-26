<script lang="ts">
	import '@fontsource/press-start-2p/index.css';
	import '../app.css';
	import { dev } from '$app/env';
	import { onMount } from 'svelte';
	import { pwa } from '#lib/pwa.svelte.ts';
	import BattleTransition from '#lib/components/BattleTransition.svelte';
	let { children } = $props();

	onMount(() => {
		pwa.start();
		// Saat pengembangan, service worker dimatikan supaya perubahan kode langsung terlihat.
		if (!dev) navigator.serviceWorker?.register('/service-worker.js', { type: 'module' }).catch(() => {});
	});
</script>

<svelte:head><title>PokéDo</title></svelte:head>
{@render children()}
<BattleTransition />
