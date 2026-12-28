<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { cachedIndex, loadIndex } from '#lib/catalog-client.ts';
	import CatalogStatus from '#lib/components/CatalogStatus.svelte';
	import ModelOverview from '#lib/components/ModelOverview.svelte';
	import ModelPicker from '#lib/components/ModelPicker.svelte';
	import PartList from '#lib/components/PartList.svelte';
	import { formatCount, partCount } from '#lib/format.ts';
	import { href } from '#lib/i18n.ts';
	import { localCategory, localModel } from '#lib/names.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { fitsModel, hasNoModel, searchParts, type SearchIndex } from '#lib/search.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const PAGE_SIZE = 60;

	let query = $state('');
	let modelId = $state('');
	let categoryId = $state('');
	let hideSoldout = $state(false);
	let withoutModel = $state(false);
	let limit = $state(PAGE_SIZE);

	let index = $state.raw<SearchIndex | undefined>(cachedIndex());
	let failed = $state(false);
	let results = $state<HTMLElement>();

	// übersetzt für die Anzeige; der Suchindex arbeitet immer mit den deutschen Originalnamen
	const models = $derived(data.models.map((x) => localModel(x)));
	const categories = $derived(data.categories.map((c) => localCategory(c)));
	const modelNames = $derived(new Map(models.map((x) => [x.id, x.name])));
	const categoryNames = $derived(new Map(categories.map((c) => [c.id, c.name])));
	const model = $derived(models.find((x) => x.id === modelId));
	const filtered = $derived(!!(query.trim() || modelId || categoryId || hideSoldout || withoutModel));

	const matches = $derived(index ? searchParts(index, query) : []);
	const inStock = $derived(
		hideSoldout ? matches.filter((p) => p.availability !== 'soldout') : matches
	);
	const forModel = $derived(
		modelId
			? inStock.filter((p) => fitsModel(p, modelId))
			: withoutModel
				? inStock.filter(hasNoModel)
				: inStock
	);
	const hits = $derived(
		categoryId ? forModel.filter((p) => p.categoryId === categoryId) : forModel
	);
	const perCategory = $derived.by(() => {
		if (!index) return new Map(data.categories.map((c) => [c.id, c.partCount]));
		const counts = new Map<string, number>();
		for (const p of forModel) counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
		return counts;
	});
	/** Treffer derselben Suche, bei denen die Quelle kein Modell nennt */
	const unassigned = $derived(
		modelId
			? inStock.filter((p) => hasNoModel(p) && (!categoryId || p.categoryId === categoryId)).length
			: 0
	);

	// --- Zustand in der Adresse. Die Seite ist vorgerendert, gelesen wird deshalb erst im Browser.

	function readUrl() {
		const params = new URLSearchParams(location.search);
		const known = <T extends { id: string }>(list: T[], id: string | null) =>
			list.some((x) => x.id === id) ? id! : '';
		query = params.get('q') ?? '';
		modelId = known(data.models, params.get('modell'));
		categoryId = known(data.categories, params.get('kategorie'));
		hideSoldout = params.get('verfuegbar') === '1';
		withoutModel = !modelId && params.get('ohne-modell') === '1';
		limit = PAGE_SIZE;
	}

	let timer: ReturnType<typeof setTimeout> | undefined;

	function writeUrl() {
		clearTimeout(timer);
		const params = new URLSearchParams();
		if (query.trim()) params.set('q', query.trim());
		if (modelId) params.set('modell', modelId);
		if (categoryId) params.set('kategorie', categoryId);
		if (hideSoldout) params.set('verfuegbar', '1');
		if (withoutModel) params.set('ohne-modell', '1');
		const search = params.size ? `?${params}` : '';
		if (search !== location.search) goto(location.pathname + search, { replace: true, shallow: true });
	}

	/** nach jeder Änderung durch die Bedienelemente; Tippen wird gebündelt */
	function changed(delay = 0) {
		limit = PAGE_SIZE;
		clearTimeout(timer);
		timer = setTimeout(writeUrl, delay);
	}

	beforeNavigate((navigation) => {
		if (!navigation.shallow) clearTimeout(timer);
	});
	afterNavigate((navigation) => {
		if (!navigation.shallow || navigation.type === 'popstate') readUrl();
	});

	async function load() {
		failed = false;
		try {
			index = await loadIndex(data.models, data.categories);
		} catch {
			failed = true;
		}
	}
	onMount(() => {
		load();
		return () => clearTimeout(timer);
	});

	function setModel(id: string) {
		modelId = id;
		if (id) withoutModel = false;
		changed();
	}

	function showUnassigned() {
		modelId = '';
		withoutModel = true;
		changed();
	}

	function reset() {
		query = modelId = categoryId = '';
		hideSoldout = withoutModel = false;
		changed();
	}

	async function showMore() {
		const next = limit;
		limit += PAGE_SIZE;
		await tick();
		// Tastaturfokus auf den ersten neuen Eintrag, der Knopf ist weitergerutscht
		results?.querySelectorAll<HTMLElement>('li a.source')[next]?.focus({ preventScroll: true });
	}
</script>

<svelte:head>
	<title>{m.home_heading()} | {m.site_name()}</title>
	<meta
		name="description"
		content={m.home_description({ parts: partCount(data.total), models: data.models.length })}
	/>
	<link rel="preload" href={resolve('/katalog.json')} as="fetch" crossorigin="anonymous" />
</svelte:head>

<h1>{m.home_heading()}</h1>
<CatalogStatus generatedAt={data.generatedAt} />
{#if getLocale() !== 'de'}<p class="muted intro">{m.german_parts_note()}</p>{/if}

<form class="panel needs-js" role="search" onsubmit={(e) => (e.preventDefault(), writeUrl())}>
	<ModelPicker {models} value={modelId} onchange={setModel} />

	<div>
		<label class="caption" for="q">{m.search()}</label>
		<input
			id="q"
			type="search"
			placeholder={m.search_placeholder()}
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			enterkeyhint="search"
			bind:value={query}
			oninput={() => changed(250)}
		/>
	</div>

	<div>
		<label class="caption" for="kategorie">{m.category()}</label>
		<select id="kategorie" bind:value={categoryId} onchange={() => changed()}>
			<option value="">{m.all_categories()}</option>
			{#each categories as category (category.id)}
				<option value={category.id}>{category.name} ({perCategory.get(category.id) ?? 0})</option>
			{/each}
		</select>
	</div>

	<div class="checks">
		<label>
			<input type="checkbox" bind:checked={hideSoldout} onchange={() => changed()} />
			{m.hide_soldout()}
		</label>
		{#if withoutModel}
			<label>
				<input type="checkbox" bind:checked={withoutModel} onchange={() => changed()} />
				{m.only_without_model()}
			</label>
		{/if}
	</div>
</form>

<noscript>
	<p class="notice">{m.search_noscript()}</p>
</noscript>

{#if !filtered}
	<section aria-labelledby="modelle">
		<h2 id="modelle">{m.turntables()}</h2>
		<ModelOverview {models} />
	</section>

	<section aria-labelledby="tonarme">
		<h2 id="tonarme">{m.tonearms()}</h2>
		<p class="muted">{m.tonearms_hint()}</p>
		<ul class="categories" role="list">
			{#each data.tonearms as tonearm (tonearm.name)}
				<li>
					<a href={href(`/?q=${encodeURIComponent(tonearm.name)}`)}
						>{tonearm.name}
						<span class="muted num">{formatCount(tonearm.partCount)}</span></a
					>
				</li>
			{/each}
		</ul>
	</section>

	<section aria-labelledby="gruppen">
		<h2 id="gruppen">{m.categories()}</h2>
		<ul class="categories" role="list">
			{#each categories as category (category.id)}
				<li>
					<a href={href(`/kategorie/${category.id}`)}
						>{category.name}
						<span class="muted num">{formatCount(category.partCount)}</span></a
					>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<section bind:this={results} aria-labelledby="treffer">
	<div class="resulthead">
		<h2 id="treffer">
			{#if !filtered}{m.all_parts()}{:else if model}{m.parts_for({ model: model.name })}{:else if withoutModel}{m.parts_without_model()}{:else}{m.results()}{/if}
		</h2>
		<p class="num" role="status">
			{#if index}{partCount(hits.length)}{:else if !failed}{m.loading_list({ parts: partCount(data.total) })}{/if}
		</p>
		{#if filtered}
			<button class="textbutton" onclick={reset}>{m.reset_filters()}</button>
		{/if}
		{#if model}
			<a href={href(`/modell/${model.id}`)}>{m.model_overview_link({ model: model.name })}</a>
		{/if}
	</div>

	{#if failed}
		<div class="notice">
			<p>{m.load_failed()}</p>
			<button class="button" onclick={load}>{m.try_again()}</button>
		</div>
	{:else if index}
		{#if hits.length}
			<PartList parts={hits.slice(0, limit)} {modelNames} {categoryNames} currentModelId={modelId || undefined} />
			{#if hits.length > limit}
				<p class="more">
					<button class="button" onclick={showMore}>{m.show_more()}</button>
					<span class="muted num">{m.count_of({ count: formatCount(limit), total: formatCount(hits.length) })}</span>
				</p>
			{/if}
		{:else}
			<div class="notice">
				<p>{m.no_results()}</p>
				{#if query.trim() && matches.length}
					<button
						class="textbutton"
						onclick={() => {
							modelId = categoryId = '';
							hideSoldout = withoutModel = false;
							changed();
						}}>{m.search_without_filters({ query: query.trim(), count: formatCount(matches.length) })}</button
					>
				{:else if query.trim()}
					<p class="muted">{m.search_hint()}</p>
				{/if}
			</div>
		{/if}
		{#if unassigned}
			<p class="more">
				<button class="textbutton" onclick={showUnassigned}
					>{(query.trim() ? m.unassigned_match : m.unassigned_browse)({
						n: unassigned,
						count: formatCount(unassigned)
					})}</button
				>
			</p>
		{/if}
	{/if}
</section>

<style>
	.panel {
		display: grid;
		gap: 0.875rem 1.25rem;
		margin-top: 1rem;
		padding: 1rem;
		background: var(--plate);
		border-radius: var(--radius);
	}

	.caption {
		display: block;
		margin-bottom: 0.25rem;
		font-weight: 700;
	}

	.checks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.5rem;
	}

	.checks label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 1.75rem;
	}

	section {
		margin-top: 2rem;
	}

	h2 {
		margin-bottom: 0.5rem;
	}

	.intro {
		margin-top: 0.375rem;
	}

	h2 + .muted {
		margin-bottom: 0.5rem;
	}

	.categories {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.5rem;
		padding-block: 0.5rem;
		border-block: 1px solid var(--line);
		border-top-color: var(--ink);
	}

	.categories a {
		display: block;
		padding-block: 0.25rem;
		text-decoration: none;
	}

	.categories a:hover {
		text-decoration: underline;
	}

	.resulthead {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 1.25rem;
		margin-bottom: 0.5rem;
	}

	.resulthead h2 {
		margin: 0;
	}

	.notice {
		display: grid;
		justify-items: start;
		gap: 0.75rem;
		padding-block: 1.25rem;
	}

	.more {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		margin-top: 1.25rem;
	}

	@media (min-width: 52rem) {
		.panel {
			grid-template-columns: 1.1fr 1.3fr 1fr;
		}

		.checks {
			grid-column: 1 / -1;
		}
	}
</style>
