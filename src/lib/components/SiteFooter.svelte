<script lang="ts">
	import LinkedText from './LinkedText.svelte';
	import { formatDate, formatPrice } from '#lib/format.ts';
	import { SHIPPING_FROM, SMALL_ORDER_FEE, SMALL_ORDER_LIMIT } from '#lib/order.ts';
	import { m } from '#lib/paraglide/messages.js';

	let { generatedAt, sourceUrl }: { generatedAt?: string; sourceUrl?: string } = $props();
</script>

<footer>
	<div class="wrap columns">
		<section>
			<h2>{m.how_to_order()}</h2>
			<p>
				{m.footer_order({
					limit: formatPrice(SMALL_ORDER_LIMIT),
					fee: formatPrice(SMALL_ORDER_FEE),
					shipping: formatPrice(SHIPPING_FROM)
				})}
			</p>
			<p>
				<a href="https://plattenspieler-reparatur.de/wie-bestellen/" target="_blank" rel="noopener"
					>{m.footer_order_link()}</a
				>
			</p>
		</section>
		<section>
			<h2>{m.footer_about_heading()}</h2>
			<p>
				<LinkedText
					text={m.footer_about()}
					links={[
						{
							href: sourceUrl ?? 'https://plattenspieler-reparatur.de/thorens-ersatzteile/',
							target: '_blank',
							rel: 'noopener'
						}
					]}
				/>
			</p>
			{#if generatedAt}
				<p>{m.data_as_of()} <time datetime={generatedAt}>{formatDate(generatedAt)}</time></p>
			{/if}
		</section>
	</div>
</footer>

<style>
	footer {
		margin-top: 4rem;
		padding-block: 2rem 2.5rem;
		background: var(--plate);
		font-size: 0.9375rem;
	}

	.columns {
		display: grid;
		gap: 2rem 4rem;
	}

	h2 {
		font-size: 1rem;
	}

	p {
		margin-top: 0.5rem;
		max-width: 60ch;
	}

	@media (min-width: 48rem) {
		.columns {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
