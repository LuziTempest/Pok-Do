<script lang="ts">
	import { ELEMEN } from '#lib/makhluk.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import Item from './Item.svelte';
	import Modal from './Modal.svelte';
	import Mon from './Mon.svelte';
	import TypeText from './TypeText.svelte';
	const app = useApp();
	const ring = $derived(app.ring!);
	const m = $derived(app.mon(ring.o));
	const close = () => (app.ring = null);
</script>

<Modal title="Pengingat {ring.time}" onclose={close} width={480}>
	<div class="arena" style="background-image:url(/nm/latar/{ELEMEN[m.mon.elemen].latar}.webp)">
		<span class="bell"><Item id="genta" size={64} /></span>
		<Mon id={m.mon.id} rare={m.rare} size={96} act="serang" />
	</div>
	<p class="say"><TypeText text={`${m.mon.nama} membawa tugas ${ring.o.todo.title}! Apa yang akan ${app.user.name} lakukan?`} /></p>
	<div class="grid">
		<button class="btn primary" onclick={() => { void app.setStatus(ring.o, 'done'); close(); }}>Selesai</button>
		<button class="btn" onclick={() => { void app.setStatus(ring.o, 'progress'); close(); }}>Kerjakan</button>
		<button class="btn" onclick={() => app.snooze(10)}>Tunda 10 menit</button>
		<button class="btn" onclick={close}>Tutup</button>
	</div>
</Modal>

<style>
	.arena { display: flex; justify-content: space-around; align-items: flex-end; height: 160px; padding-bottom: 14px; background-size: cover; background-position: 70% 40%; image-rendering: pixelated; }
	.bell { animation: ring 0.5s steps(4) infinite; transform-origin: 50% 10%; margin-bottom: 14px; }
	@keyframes ring { 25% { rotate: -16deg; } 75% { rotate: 16deg; } }
	.say { min-height: 3.2em; padding: 12px 4px; font-size: 1.1875rem; }
	.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
</style>
