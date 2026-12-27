<script lang="ts">
	/** Adegan singkat saat makhluk muncul, tertangkap, atau membuka warna langka. */
	import { untrack } from 'svelte';
	import { fly } from 'svelte/transition';
	import { ELEMEN } from '#lib/makhluk.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import Crystal from './Crystal.svelte';
	import Effect from './Effect.svelte';
	import Mon from './Mon.svelte';
	import Person from './Person.svelte';
	const app = useApp();
	// Komponen dibuat ulang untuk tiap adegan, jadi cukup dibaca sekali.
	const e = untrack(() => app.encounter!);
	const el = ELEMEN[e.mon.elemen];
	const text = e.mode === 'appear' ? `${e.mon.nama} muncul! Selesaikan "${e.title}" untuk menangkapnya.` : e.mode === 'catch' ? `${e.mon.nama} tertangkap! +20 XP` : `Warna langka ${e.mon.nama} terbuka!`;
</script>

<div class="win meet" role="status" transition:fly={{ y: -30, duration: app.settings.motion ? 160 : 0 }}>
	<div class="arena {e.mode}" style="background-image:url(/nm/latar/{el.latar}.webp)">
		<span class="me"><Person who={app.user.avatar} size={96} act={e.mode === 'appear' ? 'diam' : 'sorak'} /></span>
		<span class="mon"><Mon id={e.mon.id} rare={e.rare} size={96} act={e.mode === 'rare' ? 'serang' : 'diam'} /></span>
		<span class="fx"><Effect elemen={e.mon.elemen} size={128} delay={e.mode === 'catch' ? 0.35 : 0.55} /></span>
		{#if e.mode !== 'rare'}<span class="ball"><Crystal kind={el.kristal} size={48} /></span>{/if}
	</div>
	<p>{text}</p>
</div>

<style>
	.meet { position: fixed; z-index: 50; left: 50%; top: calc(84px + env(safe-area-inset-top, 0px)); width: min(400px, calc(100vw - 24px)); margin-left: calc(min(400px, 100vw - 24px) / -2); padding: 9px; pointer-events: none; }
	.arena { position: relative; height: 172px; overflow: hidden; background-size: auto 215px; background-position: 82% 34%; image-rendering: pixelated; }
	.mon, .fx, .ball, .me { position: absolute; }
	.mon { right: 34px; bottom: 18px; transform-origin: 50% 90%; }
	.fx { right: 18px; bottom: 8px; }
	.ball { right: 58px; bottom: 26px; }
	.me { left: 18px; bottom: 6px; }
	p { padding: 10px 8px 6px; font-size: 1.125rem; overflow-wrap: anywhere; }
	.appear .ball { animation: toss 0.55s linear both, gone 0.1s 0.6s forwards; }
	.appear .mon { animation: emerge 0.35s 0.7s steps(6) both; }
	.catch .mon { animation: emerge 0.4s 0.55s steps(6) reverse both; }
	.catch .ball { animation: toss 0.45s linear both, shake 0.4s 1.1s steps(4) 2; }
	.rare .mon { animation: glow 0.3s steps(2) 4; }
	@keyframes toss { from { transform: translate(-210px, -10px); } 50% { transform: translate(-100px, -72px); } }
	@keyframes emerge { from { transform: scale(0); filter: brightness(4); } }
	@keyframes gone { to { opacity: 0; } }
	@keyframes shake { 25% { transform: translateX(-5px) rotate(-14deg); } 75% { transform: translateX(5px) rotate(14deg); } }
	@keyframes glow { 50% { filter: brightness(3); } }
</style>
