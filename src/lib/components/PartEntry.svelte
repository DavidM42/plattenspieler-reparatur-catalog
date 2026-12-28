<script lang="ts">
	import NoteButton from './NoteButton.svelte';
	import { formatPrice } from '#lib/format.ts';
	import { href } from '#lib/i18n.ts';
	import { m } from '#lib/paraglide/messages.js';
	import type { Part } from '#lib/types.ts';

	interface Props {
		part: Part;
		/** Model.id → Name */
		modelNames: Map<string, string>;
		/** nur angeben, wenn die Teilegruppe nicht schon aus der Seite hervorgeht */
		categoryName?: string;
		/** Modell der aktuellen Seite, wird nicht noch einmal verlinkt */
		currentModelId?: string;
		headingLevel?: 2 | 3;
	}
	let { part, modelNames, categoryName, currentModelId, headingLevel = 3 }: Props = $props();

	const VISIBLE_MODELS = 5;
	const uid = $props.id();
	let expanded = $state(false);

	const others = (ids: string[]) => ids.filter((id) => id !== currentModelId && modelNames.has(id));
	const direct = $derived(others(part.modelIds));
	const viaTonearm = $derived(others(part.tonearmModelIds));
	const onlyViaTonearm = $derived(!!currentModelId && part.tonearmModelIds.includes(currentModelId));
	const soldout = $derived(part.availability === 'soldout');
	const long = $derived(part.description.length > 150);
</script>

{#snippet modelLink(id: string)}
	<a href={href(`/modell/${id}`)}>{modelNames.get(id)}</a>
{/snippet}

{#snippet modelList(label: string, ids: string[])}
	<!-- ein einzelnes weiteres Modell lohnt kein Aufklappen -->
	{const visible = $derived(ids.length <= VISIBLE_MODELS + 1 ? ids.length : VISIBLE_MODELS)}
	<p>
		<span class="muted">{label}</span>
		{#each ids.slice(0, visible) as id, i (id)}{#if i}{', '}{/if}{@render modelLink(id)}{/each}
	</p>
	{#if ids.length > visible}
		<details>
			<summary>{m.more_models({ count: ids.length - visible })}</summary>
			<p>
				{#each ids.slice(visible) as id, i (id)}{#if i}{', '}{/if}{@render modelLink(id)}{/each}
			</p>
		</details>
	{/if}
{/snippet}

<article class={{ soldout }}>
	{#if part.images.length}
		<a class="thumb" href={part.images[0]} target="_blank" rel="noopener noreferrer">
			<!-- alt="" lässt bei defektem Bild den Platzhalter der Fläche stehen -->
			<img src={part.images[0]} alt="" width="96" height="80" loading="lazy" decoding="async" referrerpolicy="no-referrer" />
			<span class="sr-only">{m.enlarge_image()} <span lang="de">{part.title}</span></span>
		</a>
	{:else}
		<div class="thumb"></div>
	{/if}

	<div class="main">
		<svelte:element this={`h${headingLevel}`} class="title" lang="de">{part.title}</svelte:element>
		{#if categoryName || part.articleNumbers.length}
			<p class="meta">
				{#if part.articleNumbers.length}
					<span class="num">{m.article_numbers({ numbers: part.articleNumbers.join(', ') })}</span>
				{/if}
				{#if categoryName}
					<a href={href(`/kategorie/${part.categoryId}`)}>{categoryName}</a>
				{/if}
			</p>
		{/if}
		{#if part.description}
			<p id="{uid}-text" lang="de" class={['description', { clamped: long && !expanded }]}>{part.description}</p>
			{#if long}
				<button
					class="textbutton more needs-js"
					aria-expanded={expanded}
					aria-controls="{uid}-text"
					onclick={() => (expanded = !expanded)}>{expanded ? m.show_less() : m.show_full_text()}</button
				>
			{/if}
		{/if}
	</div>

	<div class="fits">
		{#if onlyViaTonearm}
			<p>{m.fits_via_tonearm()}</p>
		{/if}
		{#if direct.length}
			{@render modelList(currentModelId ? m.fits_also() : m.fits(), direct)}
		{/if}
		{#if part.tonearms.length}
			<p><span class="muted">{m.tonearm()}</span> {part.tonearms.join(', ')}</p>
		{/if}
		{#if viaTonearm.length}
			{@render modelList(onlyViaTonearm ? m.fitted_also_on() : m.fitted_on(), viaTonearm)}
		{/if}
		{#if !currentModelId && !part.modelIds.length && !part.tonearms.length}
			<p class="muted">{m.without_model()}</p>
		{/if}
	</div>

	<div class="offer">
		{#each part.prices as price, i (i)}
			<p class={['price num', { 'main-price': i === 0 }]}>
				{#if price.original}
					<s><span class="sr-only">{m.formerly()} </span>{formatPrice(price.original)}</s>
				{/if}
				<strong>{formatPrice(price.amount)}</strong>
				{#if price.label}<span class="label" lang="de">{price.label}</span>{/if}
			</p>
		{/each}
		{#if soldout}
			<p class="state">{m.soldout()}</p>
		{:else if part.availability === 'last'}
			<p class="state last">{m.last_one()}</p>
		{/if}
		{#if !soldout && !part.prices.length}
			<p class="state">{m.on_request()}</p>
		{/if}
		<a class="source" href={part.sourceUrl} target="_blank" rel="noopener"
			>{m.view_on_shop({ shop: 'plattenspieler-reparatur.de' })}<span class="sr-only"
				>: <span lang="de">{part.title}</span> ({m.new_tab()})</span
			></a
		>
		{#if !soldout}
			<NoteButton {part} />
		{/if}
	</div>
</article>

<style>
	article {
		display: grid;
		grid-template-columns: 4.5rem minmax(0, 1fr);
		grid-template-areas: 'thumb main' 'thumb offer' 'fits fits';
		gap: 0.5rem 0.875rem;
		padding-block: 0.875rem;
		font-size: 0.9375rem;
	}

	/* Platzhalter: leere Bildfläche mit Fadenkreuz wie in der Explosionszeichnung */
	.thumb {
		grid-area: thumb;
		position: relative;
		display: block;
		width: 100%;
		aspect-ratio: 6 / 5;
		overflow: hidden;
		background: var(--plate);
		border-radius: var(--radius);
	}

	.thumb::before,
	.thumb::after {
		content: '';
		position: absolute;
		inset: 50% auto auto 50%;
		width: 1rem;
		height: 1px;
		background: var(--line-strong);
		translate: -50% 0;
	}

	.thumb::after {
		rotate: 90deg;
	}

	img {
		position: relative;
		z-index: 1;
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.main {
		grid-area: main;
	}

	.title {
		font-size: 1rem;
		line-height: 1.3;
		font-weight: 700;
	}

	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.875rem;
		margin-top: 0.125rem;
		color: var(--ink-2);
	}

	.description {
		margin-top: 0.25rem;
		max-width: 65ch;
	}

	.clamped {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}

	.more,
	summary {
		min-height: 1.5rem;
		font-size: 0.875rem;
		color: var(--ink-2);
	}

	.fits {
		grid-area: fits;
		font-size: 0.875rem;
		line-height: 1.55;
	}

	.fits:not(:has(*)) {
		display: none;
	}

	.fits a {
		white-space: nowrap;
	}

	summary {
		width: fit-content;
		cursor: pointer;
	}

	summary:hover {
		color: var(--accent);
	}

	.offer {
		grid-area: offer;
	}

	.price {
		line-height: 1.4;
	}

	.main-price strong {
		font-size: 1.125rem;
	}

	s,
	.label {
		color: var(--ink-2);
	}

	.label {
		font-size: 0.875rem;
	}

	.state {
		font-weight: 700;
	}

	.last {
		color: var(--accent);
	}

	.source {
		display: inline-block;
		margin-top: 0.25rem;
		padding-block: 0.125rem;
		color: var(--accent);
		font-size: 0.875rem;
		text-decoration-color: currentColor;
	}

	.source:hover {
		text-decoration-thickness: 2px;
	}

	.soldout .title,
	.soldout .price strong {
		font-weight: 400;
		color: var(--ink-2);
	}

	.soldout img {
		filter: grayscale(1);
	}

	/* bezieht sich auf die Breite der Liste, siehe PartList */
	@container (min-width: 46rem) {
		article {
			grid-template-columns: 6rem minmax(0, 1fr) minmax(9rem, 13rem) 11.5rem;
			grid-template-areas: 'thumb main fits offer';
			gap: 0 1.25rem;
		}

		.fits:not(:has(*)) {
			display: block;
		}
	}
</style>
