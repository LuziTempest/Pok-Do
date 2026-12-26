<script lang="ts">
	import { page } from '$app/state';
	import Sprite from '#lib/components/Sprite.svelte';
</script>

<main>
	<div class="win">
		<Sprite sheet="dodo" frame={3} size={96} />
		<h1>{page.status === 404 ? 'Dodo tersesat!' : 'Aduh, ada masalah'}</h1>
		<p>{page.status === 404 ? 'Halaman ini tidak ditemukan.' : 'Server belum bisa menjawab. Pastikan database sudah terhubung, lalu muat ulang halaman ini.'}</p>
		<a class="btn primary" href="/tugas" data-sveltekit-reload>Kembali ke tugas</a>
	</div>
</main>

<style>
	main { min-height: 100dvh; display: grid; place-items: center; padding: 16px; }
	.win { display: grid; justify-items: center; gap: 14px; max-width: 420px; padding: 28px; text-align: center; }
	h1 { font-size: 1.125rem; }
</style>
