<script lang="ts">
	import { onMount } from 'svelte';
	import { loadParts } from '#lib/catalog-client.ts';
	import QuantityStepper from '#lib/components/QuantityStepper.svelte';
	import { formatDate, formatPrice } from '#lib/format.ts';
	import { href } from '#lib/i18n.ts';
	import { localCategory } from '#lib/names.ts';
	import {
		FREE_SHIPPING_LIMIT, SMALL_ORDER_LIMIT, isOrderable, lineTotal, priceOf, summarize, toText
	} from '#lib/order.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { wishlist } from '#lib/wishlist.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const categoryNames = $derived(new Map(data.categories.map((c) => [c.id, localCategory(c).name])));
	/** Der Text geht an den Anbieter und bleibt deshalb in jeder Sprache deutsch */
	const germanCategories = $derived(new Map(data.categories.map((c) => [c.id, c.name])));
	const items = $derived(wishlist.items);
	const sum = $derived(summarize(items));
	const text = $derived(toText(items, germanCategories));

	let copied = $state<'yes' | 'failed' | undefined>();
	let preview = $state<HTMLDetailsElement>();
	let stale = $state(false);

	// Bestätigung gilt nur für den kopierten Stand
	$effect(() => {
		text;
		copied = undefined;
	});

	onMount(async () => {
		try {
			wishlist.refresh(await loadParts());
		} catch {
			stale = true;
		}
	});

	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			copied = 'yes';
		} catch {
			// ohne HTTPS oder Berechtigung: Text zum Selbstkopieren markieren
			copied = 'failed';
			if (!preview) return;
			preview.open = true;
			getSelection()?.selectAllChildren(preview.querySelector('pre')!);
		}
	}
</script>

<svelte:head>
	<title>{m.wishlist()} | {m.site_name()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<p><a href={href('/')}>{m.back_to_search()}</a></p>
<h1>{m.wishlist()}</h1>

<noscript><p class="hint">{m.wishlist_noscript()}</p></noscript>

{#if wishlist.undoable}
	<p class="undo">
		{wishlist.undoable.label}
		<button type="button" class="textbutton" onclick={() => wishlist.undo()}>{m.undo()}</button>
	</p>
{/if}

{#if wishlist.ready && !items.length}
	<p class="hint">{m.wishlist_empty()}</p>
{:else if items.length}
	{#if stale}
		<p class="hint">{m.wishlist_stale()}</p>
	{/if}

	<div class="layout">
		<ul role="list">
			{#each items as item (`${item.part.id}#${item.variant}`)}
				{const part = $derived(item.part)}
				{const total = $derived(lineTotal(item))}
				{const taken = $derived(wishlist.entries(part.id).map((other) => other.variant))}
				<li class={{ off: !isOrderable(item) }}>
					<div class="what">
						<h2>
							<a href={part.sourceUrl} target="_blank" rel="noopener"
								><span lang="de">{part.title}</span><span class="sr-only"> ({m.view_at_shop()})</span></a
							>
						</h2>
						<p class="muted">
							{#if part.articleNumbers.length}<span class="num">{m.article_numbers({ numbers: part.articleNumbers.join(', ') })}</span
								>,{/if}
							{categoryNames.get(part.categoryId) ?? ''}
						</p>
						{#if part.prices.length > 1}
							<label class="variant">
								<span>{m.variant()}</span>
								<select
									value={item.variant}
									onchange={(e) => wishlist.setVariant(item, Number(e.currentTarget.value))}
								>
									{#each part.prices as price, i (i)}
										<option value={i} lang="de" disabled={i !== item.variant && taken.includes(i)}
											>{formatPrice(price.amount)}{price.label ? `, ${price.label}` : ''}</option
										>
									{/each}
								</select>
							</label>
							{#if taken.length < part.prices.length && item.variant === taken.at(-1)}
								<button type="button" class="textbutton small" onclick={() => wishlist.add(part)}
									>{m.add_variant()}</button
								>
							{/if}
						{:else if priceOf(item)?.label}
							<p class="muted" lang="de">{priceOf(item)?.label}</p>
						{/if}
						{#if item.missing}
							<p class="state">{m.gone()}</p>
						{:else if part.availability === 'soldout'}
							<p class="state">{m.soldout_excluded()}</p>
						{:else if part.availability === 'last'}
							<p class="state">{m.last_one()}</p>
						{/if}
					</div>
					<div class="amount">
						<QuantityStepper
							value={item.quantity}
							label={part.title}
							onchange={(n) => wishlist.setQuantity(item, n)}
						/>
						<button type="button" class="textbutton small" onclick={() => wishlist.remove(item)}
							>{m.remove()}<span class="sr-only">: <span lang="de">{part.title}</span></span></button
						>
					</div>
					<div class="total num">
						{#if total !== null}
							<strong>{formatPrice(total)}</strong>
							{#if item.quantity > 1}<span class="muted">{m.each({ price: formatPrice(priceOf(item)!.amount) })}</span>{/if}
						{:else if isOrderable(item)}
							{m.on_request()}
						{/if}
					</div>
				</li>
			{/each}
		</ul>

		<section class="summary" aria-labelledby="summe">
			<h2 id="summe">{m.costs()}</h2>
			<dl class="num">
				<div>
					<dt>{m.goods()}</dt>
					<dd>{formatPrice(sum.goods)}</dd>
				</div>
				{#if sum.fee}
					<div>
						<dt>{m.small_order_fee()}</dt>
						<dd>{formatPrice(sum.fee)}</dd>
					</div>
				{/if}
				<div>
					<dt>{m.shipping()}</dt>
					<dd>{sum.shippingFrom ? m.from_price({ price: formatPrice(sum.shippingFrom) }) : m.free()}</dd>
				</div>
				<div class="grand">
					<dt>{m.estimated_total()}</dt>
					<dd>{sum.shippingFrom ? m.from_price({ price: formatPrice(sum.totalFrom) }) : formatPrice(sum.totalFrom)}</dd>
				</div>
			</dl>

			{#if sum.unpriced}
				<p>{m.unpriced({ n: sum.unpriced })}</p>
			{/if}
			{#if sum.fee}
				<p>
					{m.fee_hint({
						limit: formatPrice(SMALL_ORDER_LIMIT),
						missing: formatPrice(SMALL_ORDER_LIMIT - sum.goods)
					})}
				</p>
			{/if}
			{#if sum.excludedFromFreeShipping}
				<p>{m.no_free_shipping({ limit: formatPrice(FREE_SHIPPING_LIMIT) })}</p>
			{/if}

			<button type="button" class="button primary" onclick={copy}>{m.copy_list()}</button>
			{#if getLocale() !== 'de'}<p class="muted">{m.copied_text_note()}</p>{/if}
			<p role="status">
				{#if copied === 'yes'}{m.copied()}{:else if copied === 'failed'}{m.copy_failed()}{/if}
			</p>
			<details bind:this={preview}>
				<summary>{m.show_text()}</summary>
				<pre lang="de">{text}</pre>
			</details>

			<p class="muted">
				{m.order_disclaimer()}
				{#if data.generatedAt}{m.prices_as_of({ date: formatDate(data.generatedAt) })}{/if}
				<a href="https://plattenspieler-reparatur.de/wie-bestellen/" target="_blank" rel="noopener">{m.how_to_order()}</a>
			</p>
			<button type="button" class="textbutton small" onclick={() => wishlist.clear()}>{m.clear_list()}</button>
		</section>
	</div>
{/if}

<style>
	h1 {
		margin-top: 0.75rem;
	}

	.hint,
	.undo {
		margin-top: 1rem;
		max-width: 60ch;
	}

	.undo {
		max-width: none;
		padding: 0.625rem 0.875rem;
		background: var(--plate);
		border-radius: var(--radius);
	}

	.layout {
		display: grid;
		gap: 2rem 3rem;
		margin-top: 1.25rem;
	}

	ul {
		border-top: 1px solid var(--ink);
	}

	li {
		display: grid;
		grid-template-columns: 1fr auto;
		grid-template-areas: 'what what' 'amount total';
		gap: 0.625rem 1.25rem;
		padding-block: 0.875rem;
		border-bottom: 1px solid var(--line);
		font-size: 0.9375rem;
	}

	li h2 {
		font-size: 1rem;
		line-height: 1.3;
	}

	li h2 a {
		text-decoration-color: transparent;
	}

	li h2 a:hover {
		text-decoration-color: currentColor;
	}

	.off h2 {
		font-weight: 400;
		color: var(--ink-2);
	}

	.what {
		grid-area: what;
		min-width: 0;
	}

	.variant {
		display: grid;
		gap: 0.125rem;
		max-width: 26rem;
		margin-top: 0.5rem;
		font-size: 0.875rem;
	}

	.variant select {
		height: 2.25rem;
		text-overflow: ellipsis;
	}

	.small {
		min-height: 1.75rem;
		font-size: 0.875rem;
	}

	.state {
		font-weight: 700;
	}

	.amount {
		grid-area: amount;
		display: flex;
		align-items: center;
		gap: 0.875rem;
	}

	.total {
		grid-area: total;
		display: grid;
		align-content: center;
		justify-items: end;
		text-align: right;
	}

	.total strong {
		font-size: 1.0625rem;
	}

	.total .muted {
		font-size: 0.875rem;
	}

	.summary {
		display: grid;
		justify-items: start;
		align-content: start;
		align-self: start;
		gap: 0.75rem;
		padding: 1rem;
		background: var(--plate);
		border-radius: var(--radius);
		font-size: 0.9375rem;
	}

	dl {
		width: 100%;
	}

	dl div {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		padding-block: 0.25rem;
	}

	dd {
		white-space: nowrap;
	}

	.grand {
		margin-top: 0.25rem;
		border-top: 1px solid var(--ink);
		font-size: 1.0625rem;
		font-weight: 700;
	}

	.primary {
		width: 100%;
		background: var(--accent);
		border-color: var(--accent);
		color: var(--on-accent);
		font-weight: 700;
	}

	.primary:hover {
		background: var(--ink);
		border-color: var(--ink);
		color: var(--bg);
	}

	[role='status']:empty {
		display: none;
	}

	details {
		width: 100%;
		min-width: 0;
	}

	summary {
		min-height: 1.5rem;
		cursor: pointer;
	}

	pre {
		margin: 0.5rem 0 0;
		padding: 0.75rem;
		background: var(--field);
		font: 0.8125rem/1.5 ui-monospace, Menlo, Consolas, monospace;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	@media (min-width: 40rem) {
		li {
			grid-template-columns: minmax(0, 1fr) auto 7rem;
			grid-template-areas: 'what amount total';
		}

		.amount {
			align-self: start;
		}

		.total {
			align-content: start;
			padding-top: 0.375rem;
		}
	}

	@media (min-width: 64rem) {
		.layout {
			grid-template-columns: minmax(0, 1fr) 22rem;
		}

		.summary {
			position: sticky;
			top: 1rem;
		}
	}
</style>
