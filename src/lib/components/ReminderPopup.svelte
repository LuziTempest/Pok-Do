<script lang="ts">
	import { useApp } from '#lib/store.svelte.ts';
	import Creature from './Creature.svelte';
	import TypeText from './TypeText.svelte';
	import Modal from './Modal.svelte';
	const app = useApp();
	const ring = $derived(app.ring!);
	const mon = $derived(app.dex[app.creature(ring.o.todo).row]);
	const close = () => (app.ring = null);
</script>

<Modal title="Pengingat {ring.time}" onclose={close} width={480}>
	<div class="arena"><Creature row={mon.creature.row} grown={mon.grown} size={120} flip /></div>
	<p class="say"><TypeText text={`${mon.grown ? mon.creature.grown : mon.creature.name} membawa tugas ${ring.o.todo.title}! Apa yang akan ${app.user.name} lakukan?`} /></p>
	<div class="grid">
		<button class="btn primary" onclick={() => { void app.setStatus(ring.o, 'done'); close(); }}>Selesai</button>
		<button class="btn" onclick={() => { void app.setStatus(ring.o, 'progress'); close(); }}>Kerjakan</button>
		<button class="btn" onclick={() => app.snooze(10)}>Tunda 10 menit</button>
		<button class="btn" onclick={close}>Tutup</button>
	</div>
</Modal>

<style>
	.arena { position: relative; display: grid; place-items: center; padding: 12px; background: linear-gradient(var(--frame-soft) 58%, var(--bg-2) 58%); }
	.arena::before { content: ''; position: absolute; bottom: 4px; width: 200px; height: 34px; border-radius: 50%; background: var(--bg); box-shadow: inset 0 0 0 4px rgb(255 255 255 / 0.35); }
	.arena :global(.creature) { position: relative; }
	.say { min-height: 3.2em; padding: 12px 4px; font-size: 1.1875rem; }
	.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
</style>
