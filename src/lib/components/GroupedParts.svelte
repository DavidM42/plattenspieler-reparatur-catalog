<script lang="ts">
	import PartList from './PartList.svelte';
	import { formatCount, partCount } from '#lib/format.ts';
	import { localCategory, localModel } from '#lib/names.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { buildIndex, searchParts, type CategoryRef, type ModelRef } from '#lib/search.ts';
	import type { Part } from '#lib/types.ts';

	interface Props {
		parts: Part[];
		models: ModelRef[];
		categories: CategoryRef[];
		/** nach Teilegruppe gliedern (Modellseite) oder flach zeigen (Teilegruppenseite) */
		grouped?: boolean;
		currentModelId?: string;
	}
	let { parts, models, categories, grouped = false, currentModelId }: Props = $props();

	const uid = $props.id();
	let query = $state('');
	let hideSoldout = $state(false);

	const modelNames = $derived(new Map(models.map((x) => [x.id, localModel(x).name])));
	const index = $derived(buildIndex(parts, models, categories));
	const soldoutCount = $derived(parts.filter((p) => p.availability === 'soldout').length);
	// ohne Eingabe bleibt die Reihenfolge vom Server
	const visible = $derived(
		(query.trim() ? searchParts(index, query) : parts).filter(
			(p) => !hideSoldout || p.availability !== 'soldout'
		)
	);
	const groups = $derived(
		categories
			.map((category) => ({ category: localCategory(category), parts: visible.filter((p) => p.categoryId === category.id) }))
			.filter((g) => g.parts.length)
	);
</script>

<div class="tools needs-js">
	<div class="search">
		<label for="{uid}-q">{m.narrow_list()}</label>
		<input id="{uid}-q" type="search" placeholder={m.narrow_placeholder()} autocomplete="off" bind:value={query} />
	</div>
	{#if soldoutCount}
		<label class="check">
			<input type="checkbox" bind:checked={hideSoldout} />
			{m.hide_soldout_count({ count: soldoutCount })}
		</label>
	{/if}
	<p class="count num" role="status">
		{visible.length === parts.length
			? partCount(parts.length)
			: m.count_of({ count: formatCount(visible.length), total: partCount(parts.length) })}
	</p>
</div>

{#if getLocale() !== 'de'}<p class="muted note">{m.german_parts_note()}</p>{/if}

{#if !visible.length}
	<p class="empty">
		{m.none_here()}
		<button class="textbutton" onclick={() => ((query = ''), (hideSoldout = false))}>{m.show_all_parts()}</button>
	</p>
{:else if grouped}
	{#if groups.length > 1}
		<nav aria-label={m.categories_on_page()}>
			{#each groups as { category, parts } (category.id)}
				<a href="#{category.id}">{category.name} <span class="muted num">{parts.length}</span></a>
			{/each}
		</nav>
	{/if}
	{#each groups as { category, parts } (category.id)}
		<section aria-labelledby={category.id}>
			<h2 id={category.id}>{category.name}</h2>
			<PartList {parts} {modelNames} {currentModelId} />
		</section>
	{/each}
{:else}
	<PartList parts={visible} {modelNames} {currentModelId} headingLevel={2} />
{/if}

<style>
	.tools {
		display: grid;
		gap: 0.75rem 1.5rem;
		margin-block: 1.25rem 1rem;
		padding: 1rem;
		background: var(--plate);
		border-radius: var(--radius);
	}

	.search label {
		display: block;
		margin-bottom: 0.25rem;
		font-weight: 700;
	}

	.check {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 1.5rem;
	}

	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.25rem;
	}

	nav a {
		padding-block: 0.25rem;
	}

	section {
		margin-top: 1.75rem;
	}

	h2 {
		margin-bottom: 0.5rem;
	}

	.note {
		margin-bottom: 1rem;
	}

	.empty {
		padding-block: 1.5rem;
	}

	@media (min-width: 48rem) {
		.tools {
			grid-template-columns: minmax(16rem, 28rem) auto 1fr;
			align-items: end;
		}

		.check,
		.count {
			min-height: 2.75rem;
			align-content: center;
		}

		.count {
			grid-column: -2;
			text-align: right;
		}
	}
</style>
