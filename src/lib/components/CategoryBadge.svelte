<script lang="ts">
	import type { Category } from '#lib/types.ts';
	import Icon from './Icon.svelte';
	let { cat }: { cat?: Category } = $props();
</script>

<span class="cat" style="--c:{cat?.color ?? '#5a5e78'}"><Icon name={cat?.icon ?? 'label'} size={16} />{cat?.name ?? 'Tanpa kategori'}</span>

<style>
	.cat { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; padding: 2px 9px 3px 7px; background: var(--c); color: #fff; font-size: 0.9375rem; font-weight: 600; box-shadow: inset 0 -3px 0 rgb(0 0 0 / 0.22); overflow-wrap: anywhere; }
</style>
