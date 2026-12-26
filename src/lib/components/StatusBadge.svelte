<script lang="ts">
	import { STATUS_ICON, STATUS_LABEL } from '#lib/engine.ts';
	import type { Status } from '#lib/types.ts';
	import Icon from './Icon.svelte';
	let { status }: { status: Status } = $props();
</script>

<span class="st {status}"><Icon name={STATUS_ICON[status]} size={16} />{STATUS_LABEL[status]}</span>
