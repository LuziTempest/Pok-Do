<script lang="ts">
	/** Galeri semua makhluk dengan saringan elemen. Dipakai di halaman Makhluk dan saat memilih di form. */
	import { ELEMEN, ELEMENTS, SEMUA, type Elemen } from '#lib/makhluk.ts';
	import { sfx } from '#lib/sfx.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import Item from './Item.svelte';
	import Mon from './Mon.svelte';

	let { selected, onpick, filters = true }: { selected: string[]; onpick: (id: string) => void; filters?: boolean } = $props();
	const app = useApp();
	let el = $state<Elemen | ''>('');
	let show = $state<'all' | 'caught' | 'used'>('all');
	let q = $state('');

	const list = $derived(
		SEMUA.filter(
			(m) =>
				(!el || m.elemen === el) && (show === 'all' || (show === 'caught' ? app.dex.has(m.id) : selected.includes(m.id))) &&
				(!q.trim() || `${m.nama} ${m.konsep}`.toLowerCase().includes(q.trim().toLowerCase()))
		)
	);
</script>

{#if filters}
	<div class="bar">
		<label class="q"><span class="sr">Cari makhluk</span><input class="input" type="search" placeholder="Cari nama atau hewan" bind:value={q} /></label>
		<div class="chips" role="group" aria-label="Tampilkan">
			{#each [['all', 'Semua'], ['caught', 'Tertangkap'], ['used', 'Dipakai']] as const as [k, label]}<button type="button" class="chip" aria-pressed={show === k} onclick={() => { sfx('tap'); show = k; }}>{label}</button>{/each}
		</div>
		<div class="chips els" role="group" aria-label="Elemen">
			{#each ELEMENTS as e}<button type="button" class="chip" style="--c:{ELEMEN[e].color};--ct:#fff" aria-pressed={el === e} onclick={() => { sfx('tap'); el = el === e ? '' : e; }}>{e}</button>{/each}
		</div>
	</div>
{/if}
<ul>
	{#each list as m (m.id)}
		{const count = $derived(app.dex.get(m.id) ?? 0)}
		{const on = $derived(selected.includes(m.id))}
		<li>
			<button type="button" class={{ on }} aria-pressed={on} onclick={() => { sfx(on ? 'uncheck' : 'check'); onpick(m.id); }}>
				<span class="stage"><Mon id={m.id} rare={app.rare(m.id)} size={96} />{#if count}<span class="got num"><Item id="lencana" size={24} />{count}</span>{/if}</span>
				<strong>{m.nama}</strong>
				<span class="el" style="--c:{ELEMEN[m.elemen].color}">{m.elemen}</span>
				<small class="muted">{m.konsep}</small>
				{#if on}<span class="use">Dipakai</span>{/if}
			</button>
		</li>
	{:else}
		<li class="none"><Mon id="42-jelikrista" /><p class="muted">Tidak ada makhluk yang cocok.</p></li>
	{/each}
</ul>

<style>
	.bar { display: grid; gap: 9px; margin-bottom: 14px; }
	.chips { display: flex; flex-wrap: wrap; gap: 4px; }
	.els .chip { box-shadow: 0 -2px 0 var(--c), 0 2px 0 var(--c), -2px 0 0 var(--c), 2px 0 0 var(--c); }
	ul { list-style: none; margin: 0; padding: 3px; display: grid; grid-template-columns: repeat(auto-fill, minmax(138px, 1fr)); gap: 12px; }
	li { content-visibility: auto; contain-intrinsic-size: 138px 206px; padding: 3px; margin: -3px; }
	button:not(.chip) { position: relative; display: grid; justify-items: center; align-content: start; gap: 3px; width: 100%; height: 100%; padding: 6px 6px 10px; background: var(--paper-2); box-shadow: inset 0 0 0 2px var(--shade); text-align: center; line-height: 1.15; }
	button:not(.chip):hover { background: var(--gold-soft); }
	button:hover .stage :global(.mon) { translate: 0 -5px; }
	button.on { background: var(--gold-soft); box-shadow: inset 0 0 0 4px var(--gold); }
	.stage { position: relative; display: grid; place-items: end center; width: 100%; padding-top: 4px; background: radial-gradient(ellipse 46% 9px at 50% calc(100% - 9px), rgb(0 0 0 / 0.2) 98%, transparent); }
	strong { font-size: 1.1875rem; }
	small { font-size: 0.9375rem; }
	.el { padding: 1px 8px 2px; background: var(--c); color: #fff; font-size: 0.9375rem; }
	.got { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: 1px; }
	.use { position: absolute; right: -1px; top: -1px; padding: 2px 8px 3px; background: var(--gold); color: #2b2d42; font-size: 0.9375rem; }
	.none { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; }
</style>
