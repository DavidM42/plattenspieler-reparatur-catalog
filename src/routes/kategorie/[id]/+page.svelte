<script lang="ts">
	import GroupedParts from '#lib/components/GroupedParts.svelte';
	import LinkedText from '#lib/components/LinkedText.svelte';
	import RelatedLinks from '#lib/components/RelatedLinks.svelte';
	import { formatDate, partCount } from '#lib/format.ts';
	import { href } from '#lib/i18n.ts';
	import { localCategory } from '#lib/names.ts';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const category = $derived(localCategory(data.category));
</script>

<svelte:head>
	<title>{m.category_title({ category: category.name })} | {m.site_name()}</title>
	<meta
		name="description"
		content={m.category_description({ parts: partCount(data.parts.length), category: category.name })}
	/>
</svelte:head>

<p><a href={href('/')}>{m.back_to_search()}</a></p>
<h1>{category.name}</h1>
<p class="source">
	<LinkedText
		text={m.category_source({ date: formatDate(category.modified) })}
		links={[{ href: category.sourceUrl, target: '_blank', rel: 'noopener' }]}
	/>
</p>

<RelatedLinks
	label={m.category_others()}
	links={data.others.map((c) => ({
		href: href(`/kategorie/${c.id}`),
		name: localCategory(c).name
	}))}
/>

{#key data.category.id}
	<GroupedParts parts={data.parts} models={data.models} categories={[data.category]} />
{/key}

<style>
	h1 {
		margin-top: 0.75rem;
	}

	.source {
		margin-top: 0.375rem;
	}
</style>
