<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import Item from '#lib/components/Item.svelte';
	import Mon from '#lib/components/Mon.svelte';
	import MonGrid from '#lib/components/MonGrid.svelte';
	import { RARE_AT, SEMUA, TEAM_MAX } from '#lib/makhluk.ts';
	import { sfx } from '#lib/sfx.ts';
	import { useApp } from '#lib/store.svelte.ts';
	const app = useApp();
	const auto = $derived(!app.settings.team.length);
	let poke = $state('');
</script>

<svelte:head><title>Makhluk | PokéDo</title></svelte:head>

<main class="page">
	<section class="win team">
		<div class="cap">
			<h1><Item id="buku" size={32} />Makhluk di desamu</h1>
			<span class="muted num">{app.dex.size} dari {SEMUA.length} tertangkap</span>
		</div>
		<ul>
			{#each app.team as id (id)}
				{const m = $derived(app.monById(id)!)}
				<li>
					<button class="mon" aria-label="Sapa {m.nama}" onpointerenter={() => (poke = id)} onpointerleave={() => (poke = '')} onclick={() => { sfx('shake'); poke = id; }}><Mon {id} rare={app.rare(id)} size={96} act={poke === id ? 'serang' : 'diam'} /></button>
					<strong>{m.nama}</strong>
					<button class="x" aria-label="Lepas {m.nama} dari desa" onclick={() => { sfx('uncheck'); app.toggleTeam(id); }}><Icon name="close" size={18} /></button>
				</li>
			{/each}
		</ul>
		<p class="muted">{auto ? 'Dipilih otomatis dari yang terakhir tertangkap. Ketuk makhluk di bawah untuk memilih sendiri.' : `${app.team.length} dari ${TEAM_MAX} dipilih. Ketuk makhluk di bawah untuk menambah atau melepas.`}</p>
		{#if !auto}<div><button class="btn small" onclick={() => { sfx('tap'); void app.saveSettings({ team: [] }); }}><Icon name="refresh" size={18} />Kembali ke otomatis</button></div>{/if}
	</section>

	<section class="win">
		<div class="cap"><h2>Semua makhluk</h2></div>
		<ul class="how">
			<li><Item id="gulungan" />Tiap to-do memunculkan satu makhluk sesuai kategorinya.</li>
			<li><Item id="lencana" />Selesaikan to-do untuk menangkapnya.</li>
			<li><Item id="permata-air" />Tangkap makhluk yang sama {RARE_AT} kali untuk warna langka.</li>
		</ul>
		<MonGrid selected={app.team} onpick={(id) => app.toggleTeam(id)} />
	</section>
</main>

<style>
	.page { max-width: 1120px; display: grid; gap: 16px; }
	section { display: grid; gap: 12px; padding: 18px; min-width: 0; }
	.cap { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
	h1, h2 { display: flex; align-items: center; gap: 10px; font-size: 0.9375rem; }
	ul { list-style: none; margin: 0; padding: 0; }
	.team ul { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; padding: 14px 8px 10px; background: url(/nm/latar/padang.webp) 50% 78% / 1280px auto; image-rendering: pixelated; box-shadow: 0 0 0 3px #2b2d42; margin: 3px; }
	:global([data-theme='malam']) .team ul { background-image: url(/nm/latar/malam.webp); }
	:global([data-theme='samudra']) .team ul { background-image: url(/nm/latar/pantai.webp); }
	:global([data-theme='bara']) .team ul { background-image: url(/nm/latar/kawah.webp); }
	.team li { position: relative; display: grid; justify-items: center; gap: 4px; }
	.mon { background: radial-gradient(ellipse 42% 8px at 50% calc(100% - 9px), rgb(0 0 0 / 0.26) 98%, transparent); }
	.team strong { padding: 1px 9px 2px; background: #2b2d42; color: #fff; }
	.x { position: absolute; right: -8px; top: -4px; display: grid; place-items: center; width: 32px; height: 32px; background: #fffdf4; color: #2b2d42; box-shadow: 0 0 0 2px #2b2d42; }
	.how { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 8px 18px; padding: 10px 12px; background: var(--paper-2); }
	.how li { display: flex; align-items: center; gap: 10px; line-height: 1.2; }
	@media (max-width: 640px) { section { padding: 14px 12px; } .team ul { flex-wrap: nowrap; justify-content: flex-start; overflow-x: auto; gap: 12px; padding-top: 18px; } }
</style>
