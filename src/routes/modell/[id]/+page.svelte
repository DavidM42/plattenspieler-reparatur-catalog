<script lang="ts">
	import GroupedParts from '#lib/components/GroupedParts.svelte';
	import LinkedText from '#lib/components/LinkedText.svelte';
	import RelatedLinks from '#lib/components/RelatedLinks.svelte';
	import { partCount } from '#lib/format.ts';
	import { href } from '#lib/i18n.ts';
	import { localCategory, localModel } from '#lib/names.ts';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const model = $derived(localModel(data.model));
</script>

<svelte:head>
	<title>{m.model_heading({ model: model.name })} | {m.site_name()}</title>
	<meta
		name="description"
		content={m.model_description({
			parts: partCount(data.parts.length),
			model: model.name,
			categories: data.categories.map((c) => localCategory(c).name).join(', ')
		})}
	/>
</svelte:head>

<p><a href={href('/')}>{m.back_to_search()}</a></p>
<h1>{m.model_heading({ model: model.name })}</h1>

<RelatedLinks
	label={m.model_siblings({ series: model.series })}
	links={data.siblings.map((other) => ({
		href: href(`/modell/${other.id}`),
		name: localModel(other).name
	}))}
/>

{#if model.tonearms.length}
	<p class="arms">
		{m.original_tonearms({ n: model.tonearms.length })}
		{#each model.tonearms as arm, i (arm)}{#if i}{', '}{/if}<a href={href(`/?q=${encodeURIComponent(arm)}`)}>{arm}</a
			>{/each}. {m.original_tonearms_note()}
	</p>
{/if}

{#key data.model.id}
	<GroupedParts
		grouped
		parts={data.parts}
		models={data.models}
		categories={data.categories}
		currentModelId={data.model.id}
	/>
{/key}

{#if data.withoutModel}
	<p class="rest">
		<LinkedText
			text={(model.tonearms.length ? m.model_rest : m.model_rest_no_arm)({ parts: partCount(data.withoutModel) })}
			links={[{ href: href('/#tonarme') }, { href: href('/?ohne-modell=1') }]}
		/>
	</p>
{/if}

<style>
	h1 {
		margin-top: 0.75rem;
	}

	.arms {
		margin-top: 0.75rem;
		max-width: 75ch;
	}

	.rest {
		margin-top: 2rem;
	}
</style>
