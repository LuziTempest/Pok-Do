<script lang="ts">
	import { slide } from 'svelte/transition';
	import { fmtRelative } from '#lib/dates.ts';
	import { describeRepeat, SELF, STATUS_ICON, STATUS_LABEL } from '#lib/engine.ts';
	import { sfx } from '#lib/sfx.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import type { Occurrence, Status } from '#lib/types.ts';
	import CategoryBadge from './CategoryBadge.svelte';
	import Icon from './Icon.svelte';
	import Modal from './Modal.svelte';
	import Mon from './Mon.svelte';
	import StatusBadge from './StatusBadge.svelte';

	let { o, startOpen = false }: { o: Occurrence; startOpen?: boolean } = $props();
	const app = useApp();
	const id = $props.id();
	// svelte-ignore state_referenced_locally
	let open = $state(startOpen);
	let asking = $state(false);

	const m = $derived(app.mon(o));
	let excited = $state(false);
	const solo = $derived(!o.todo.subtasks.length);
	const late = $derived(Boolean(o.deadlineAt && `${app.now.date}T${app.now.time}` > o.deadlineAt));
	const when = $derived(o.end !== o.date ? `${fmtRelative(o.date, app.now.date)} sampai ${fmtRelative(o.end, app.now.date)}` : fmtRelative(o.date, app.now.date));
	const options: Status[] = ['todo', 'progress', 'done', 'missed', 'cancelled'];

	function toggleOpen() {
		sfx(open ? 'close' : 'open');
		open = !open;
	}
	function remove(keep = false) {
		asking = false;
		void app.removeTodo(o.todo, keep);
	}
</script>

<article class={[`win card ${o.status}`, { open }]} onpointerenter={() => (excited = true)} onpointerleave={() => (excited = false)}>
	<div class="top">
		{#if solo}
			<input class="check" type="checkbox" checked={o.status === 'done'} aria-label="Tandai {o.todo.title} selesai" onchange={(e) => app.toggle(o, SELF, e.currentTarget.checked)} />
		{:else}
			<span class="count num" aria-label="{o.done} dari {o.total} subtugas selesai">{o.done}/{o.total}</span>
		{/if}
		<button class="head" aria-expanded={open} aria-controls={id} onclick={toggleOpen}>
			<span class="title">{o.todo.title}</span>
			<Icon name={open ? 'chevron-up' : 'chevron-down'} />
		</button>
	</div>

	<div class="bar" aria-hidden="true"><i style="width:{(o.done / o.total) * 100}%"></i></div>

	<div class="meta">
		<StatusBadge status={o.status} />
		<CategoryBadge cat={app.cats.get(o.todo.categoryId ?? '')} />
	</div>
	<ul class="info">
		<li><Icon name="calendar" size={18} />{when}</li>
		{#if o.todo.deadline}<li class={{ late: late && o.status === 'missed' }}><Icon name="flag" size={18} /><span class="sr">Deadline</span>{o.end !== o.date ? `${fmtRelative(o.end, app.now.date)}, ` : ''}{o.todo.deadline.time}</li>{/if}
		{#if o.todo.reminders.length}<li><Icon name="bell" size={18} /><span class="sr">Pengingat</span>{o.todo.reminders.join(', ')}</li>{/if}
		{#if o.todo.repeat}<li><Icon name="repeat" size={18} />{describeRepeat(o.todo.repeat, o.todo.date)}</li>{/if}
		{#if o.completedAt}<li><Icon name="check-double" size={18} />Selesai {fmtRelative(o.completedAt.slice(0, 10), app.now.date).replace('Hari ini', 'hari ini').replace('Kemarin', 'kemarin')} {o.completedAt.slice(11)}</li>{/if}
	</ul>
	<span class="mon" title={m.mon.nama}><Mon id={m.mon.id} rare={m.rare} size={96} act={o.status === 'missed' ? 'kena' : excited && o.status !== 'cancelled' ? 'serang' : 'diam'} play={o.status !== 'cancelled'} /></span>

	{#if open}
		<div class="more" {id} transition:slide={{ duration: app.settings.motion ? 140 : 0 }}>
			{#if o.todo.notes}<p class="notes">{o.todo.notes}</p>{/if}
			{#if !solo}
				<ul class="subs">
					{#each o.todo.subtasks as s (s.id)}
						<li>
							<label>
								<input class="check" type="checkbox" checked={o.doneIds.includes(s.id)} onchange={(e) => app.toggle(o, s.id, e.currentTarget.checked)} />
								<span class={{ struck: o.doneIds.includes(s.id) }}>{s.title}</span>
							</label>
						</li>
					{/each}
				</ul>
			{/if}
			<fieldset>
				<legend class="label">Status</legend>
				<div class="opts">
					{#each options as s}
						{const blocked = $derived(late && (s === 'todo' || s === 'progress'))}
						<button class="chip" style="--c:var(--st-{s});--ct:{s === 'cancelled' ? '#241f33' : 'var(--st-ink)'}" aria-pressed={o.status === s} disabled={blocked} title={blocked ? 'Waktunya sudah lewat. Pindahkan ke hari ini dulu.' : undefined} onclick={() => { if (o.status !== s) { sfx('tap'); void app.setStatus(o, s); } }}>
							<Icon name={STATUS_ICON[s]} size={18} />{STATUS_LABEL[s]}
						</button>
					{/each}
				</div>
				<p class="muted hint">Status juga berubah sendiri mengikuti centang dan deadline.</p>
			</fieldset>
			<div class="acts">
				{#if o.status === 'missed' && !o.todo.repeat}<button class="btn small gold" onclick={() => app.moveToday(o)}><Icon name="calendar" size={18} />Pindahkan ke hari ini</button>{/if}
				<button class="btn small" onclick={() => { sfx('open'); app.editing = { todo: o.todo }; }}><Icon name="pencil" size={18} />Ubah</button>
				<button class="btn small" onclick={() => (asking = true)}><Icon name="trash" size={18} />Hapus</button>
			</div>
		</div>
	{/if}
</article>

{#if asking}
	<Modal title="Hapus to-do?" onclose={() => (asking = false)} width={460}>
		<div class="ask">
			{#if o.todo.repeat}
				<p><strong>{o.todo.title}</strong> adalah tugas berulang. Untuk melewati satu hari saja, tutup ini dan pilih status Batal.</p>
				{#if o.todo.date < app.now.date}<button class="btn gold" onclick={() => remove(true)}>Hentikan mulai hari ini, simpan riwayat</button>{/if}
				<button class="btn danger" onclick={() => remove()}>Hapus semuanya termasuk riwayat</button>
			{:else}
				<p><strong>{o.todo.title}</strong> akan dihapus permanen beserta subtugasnya.</p>
				<button class="btn danger" onclick={() => remove()}>Hapus to-do</button>
			{/if}
			<button class="btn" onclick={() => (asking = false)}>Tidak jadi</button>
		</div>
	</Modal>
{/if}

<style>
	.card { padding: 14px 14px 13px; display: grid; gap: 9px; animation: rise 0.2s steps(4) backwards; }
	.card.cancelled .title, .struck { text-decoration: line-through; text-decoration-thickness: 2px; color: var(--ink-soft); }
	.card.done .title { color: var(--ink-soft); }
	.card { min-height: 166px; align-content: start; }
	.top { display: flex; align-items: center; gap: 10px; }
	.count { flex: none; min-width: 46px; padding: 5px 7px 6px; text-align: center; background: var(--ink); color: var(--paper); font-weight: 700; }
	.done .count { background: var(--st-done); color: var(--st-ink); }
	.head { flex: 1; min-width: 0; min-height: 40px; display: flex; align-items: center; justify-content: space-between; gap: 8px; text-align: left; }
	.title { font-size: 1.1875rem; font-weight: 600; line-height: 1.2; overflow-wrap: anywhere; }
	.bar { height: 10px; padding: 2px; background: var(--ink); }
	.bar i { display: block; height: 100%; background: var(--st-done); transition: width 0.3s steps(8); box-shadow: inset 0 2px 0 rgb(255 255 255 / 0.4); }
	:global([data-theme='malam']) .bar { background: var(--shade); }
	.mon { position: absolute; right: 8px; top: 62px; pointer-events: none; }
	.cancelled .mon, .missed .mon { filter: grayscale(1); opacity: 0.6; }
	.done .mon::after { content: ''; position: absolute; right: 2px; bottom: 4px; width: 32px; height: 32px; background: url(/nm/item.webp) -224px -64px; image-rendering: pixelated; }
	.meta, .info { padding-right: 96px; }
	.meta { display: flex; flex-wrap: wrap; gap: 6px; }
	ul { list-style: none; margin: 0; padding: 0; }
	.info { display: flex; flex-wrap: wrap; gap: 3px 14px; color: var(--ink-soft); font-size: 1rem; }
	.info li { display: flex; align-items: center; gap: 5px; }
	.late { color: var(--danger); font-weight: 600; }
	.more { display: grid; gap: 13px; padding-top: 11px; border-top: 3px dotted var(--line); }
	.notes { white-space: pre-wrap; overflow-wrap: anywhere; padding: 9px 11px; background: var(--paper-2); }
	.subs label { display: flex; align-items: center; gap: 10px; min-height: 44px; cursor: pointer; overflow-wrap: anywhere; }
	.subs li + li { border-top: 2px dotted var(--shade); }
	fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
	.opts { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; }
	.opts .chip { padding: 4px 9px; font-size: 1rem; }
	.opts .chip:disabled { opacity: 0.45; cursor: not-allowed; }
	.hint { font-size: 0.9375rem; margin-top: 6px; }
	.acts { flex-wrap: wrap; display: flex; gap: 8px; }
	.ask { display: grid; gap: 11px; }
</style>
