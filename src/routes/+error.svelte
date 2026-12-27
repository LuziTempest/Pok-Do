<script lang="ts">
	import { page } from '$app/state';
	import Mon from '#lib/components/Mon.svelte';
</script>

<main>
	<div class="win">
		<Mon id="03-lampuhu" act="kena" size={192} />
		<h1>{page.status === 404 ? 'Kamu tersesat!' : 'Aduh, ada masalah'}</h1>
		<p>{page.status === 404 ? 'Halaman ini tidak ditemukan.' : page.error?.message}</p>
		<a class="btn primary" href="/tugas" data-sveltekit-reload>Kembali ke tugas</a>
	</div>
</main>

<style>
	main { min-height: 100dvh; display: grid; place-items: center; padding: 16px; }
	.win { display: grid; justify-items: center; gap: 14px; max-width: 420px; padding: 28px; text-align: center; }
	h1 { font-size: 1.125rem; }
</style>
