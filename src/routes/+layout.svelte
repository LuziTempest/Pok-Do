<script lang="ts">
	import '@fontsource/press-start-2p/index.css';
	import '../app.css';
	import BattleTransition from '#lib/components/BattleTransition.svelte';
	let { children } = $props();
</script>

<svelte:head><title>PokéDo</title></svelte:head>
{@render children()}
<BattleTransition />
