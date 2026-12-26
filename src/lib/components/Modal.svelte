<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	let { title, onclose, children, width = 560 }: { title: string; onclose: () => void; children: Snippet; width?: number } = $props();
	const id = $props.id();

	function show(node: HTMLDialogElement) {
		node.showModal();
		return () => node.close();
	}
</script>

<dialog
	{@attach show} aria-labelledby={id} style="--w:{width}px"
	oncancel={(e) => { e.preventDefault(); e.stopPropagation(); onclose(); }}
	onpointerdown={(e) => e.target === e.currentTarget && onclose()}
>
	<div class="win">
		<header>
			<h2 {id}>{title}</h2>
			<button type="button" class="btn small square" onclick={onclose} aria-label="Tutup"><Icon name="close" /></button>
		</header>
		<div class="body">{@render children()}</div>
	</div>
</dialog>

<style>
	dialog { width: min(var(--w), 100vw); max-width: none; max-height: 100dvh; margin: auto; padding: 10px; border: 0; background: none; color: var(--ink); overflow: visible; }
	dialog::backdrop { background: rgb(20 22 40 / 0.62); }
	dialog[open] { animation: rise 0.18s steps(4); }
	.win { display: flex; flex-direction: column; max-height: calc(100dvh - 26px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)); padding: 8px; }
	header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 6px 10px 12px; border-bottom: 3px dotted var(--line); }
	h2 { font-size: 0.875rem; }
	.body { overflow-y: auto; padding: 14px 12px; overscroll-behavior: contain; }
</style>
