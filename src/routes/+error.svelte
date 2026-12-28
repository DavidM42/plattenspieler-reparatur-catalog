<script lang="ts">
	import { page } from '$app/state';
	import { href } from '#lib/i18n.ts';
	import { m } from '#lib/paraglide/messages.js';

	const missing = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{missing ? m.error_not_found_title() : m.error_title()} | {m.site_name()}</title>
</svelte:head>

<h1>{missing ? m.error_not_found() : m.error_heading()}</h1>
<p>{missing ? m.error_not_found_text() : m.error_text()}</p>
<p><a href={href('/')}>{m.error_back()}</a></p>

<style>
	p {
		margin-top: 0.75rem;
	}
</style>
