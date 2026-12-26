<script lang="ts">
	/** Adegan singkat saat makhluk muncul, tertangkap, atau tumbuh besar. */
	import { untrack } from 'svelte';
	import { fly } from 'svelte/transition';
	import { useApp } from '#lib/store.svelte.ts';
	import Creature from './Creature.svelte';
	import Sprite from './Sprite.svelte';
	const app = useApp();
	// Komponen dibuat ulang untuk tiap adegan, jadi cukup dibaca sekali.
	const e = untrack(() => app.encounter!);
	const text =
		e.mode === 'appear' ? `${e.name} muncul! Selesaikan "${e.title}" untuk menangkapnya.` : e.mode === 'catch' ? `${e.name} tertangkap! +20 XP` : `${e.before} tumbuh menjadi ${e.name}!`;
</script>

<div class="win meet" role="status" transition:fly={{ y: -30, duration: app.settings.motion ? 160 : 0 }}>
	<div class={['arena', e.mode]}>
		<span class="ring" aria-hidden="true"></span>
		<span class="mon"><Creature row={e.row} grown={e.grown} size={120} flip /></span>
		{#if e.mode !== 'grow'}<span class="ball"><Sprite sheet="orb" size={48} /></span>{/if}
	</div>
	<p>{text}</p>
</div>

<style>
	.meet { position: fixed; z-index: 50; left: 50%; top: calc(84px + env(safe-area-inset-top, 0px)); width: min(380px, calc(100vw - 24px)); margin-left: calc(min(380px, 100vw - 24px) / -2); padding: 10px; pointer-events: none; }
	.arena { position: relative; height: 146px; overflow: hidden; background: linear-gradient(var(--frame-soft) 58%, var(--bg-2) 58%); }
	.ring { position: absolute; left: 50%; bottom: 6px; width: 190px; height: 34px; margin-left: -95px; border-radius: 50%; background: var(--bg); box-shadow: inset 0 0 0 4px rgb(255 255 255 / 0.35); }
	.mon { position: absolute; left: 50%; bottom: 14px; margin-left: -60px; transform-origin: 50% 100%; }
	.ball { position: absolute; left: 50%; bottom: 16px; margin-left: -24px; }
	p { padding: 10px 8px 6px; font-size: 1.125rem; overflow-wrap: anywhere; }
	.appear .ball { animation: toss 0.55s linear both, gone 0.1s 0.6s forwards; }
	.appear .mon { animation: emerge 0.35s 0.6s steps(6) both; }
	.catch .mon { animation: emerge 0.4s 0.5s steps(6) reverse both; }
	.catch .ball { animation: toss 0.45s linear both, shake 0.4s 1s steps(4) 2; }
	.grow .mon { animation: glow 0.3s steps(2) 5; }
	@keyframes toss { from { transform: translate(-190px, -10px) rotate(-360deg); } 50% { transform: translate(-80px, -80px) rotate(-180deg); } }
	@keyframes emerge { from { transform: scale(0); filter: brightness(4); } }
	@keyframes gone { to { opacity: 0; } }
	@keyframes shake { 25% { transform: translateX(-5px) rotate(-14deg); } 75% { transform: translateX(5px) rotate(14deg); } }
	@keyframes glow { 50% { filter: brightness(0) invert(1); transform: scale(0.8); } }
</style>
