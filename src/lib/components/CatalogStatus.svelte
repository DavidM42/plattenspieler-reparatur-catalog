<script lang="ts">
	import { formatDateTime } from '#lib/format.ts';
	import { m } from '#lib/paraglide/messages.js';

	let { generatedAt }: { generatedAt: string } = $props();
</script>

<p class="muted">
	{m.last_updated()} <time datetime={generatedAt}>{formatDateTime(generatedAt)}</time>.
	{m.update_schedule()}
</p>

<style>
	p {
		margin-top: 0.375rem;
	}
</style>
