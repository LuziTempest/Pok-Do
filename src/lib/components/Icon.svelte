<script lang="ts">
	import { ICONS } from '#lib/icons.ts';
	let { name, size = 24, label }: { name: string; size?: number; label?: string } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
	<path d={ICONS[name] ?? ICONS.circle} />
</svg>

<style>
	svg { flex: none; display: block; }
</style>
