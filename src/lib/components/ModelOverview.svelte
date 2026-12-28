<script lang="ts">
	import { partCount } from '#lib/format.ts';
	import { href } from '#lib/i18n.ts';
	import { groupBySeries } from '#lib/search.ts';
	import type { Model } from '#lib/types.ts';

	let { models }: { models: Pick<Model, 'id' | 'name' | 'series' | 'partCount'>[] } = $props();
	const groups = $derived(groupBySeries(models));
</script>

<dl>
	{#each groups as { series, models } (series)}
		<div>
			<dt>{series}</dt>
			<dd>
				<ul role="list">
					{#each models as model (model.id)}
						<li>
							<a href={href(`/modell/${model.id}`)}
								>{model.name}
								<span class="num" aria-hidden="true">{model.partCount}</span><span class="sr-only">{partCount(model.partCount)}</span></a
							>
						</li>
					{/each}
				</ul>
			</dd>
		</div>
	{/each}
</dl>

<style>
	dl {
		border-top: 1px solid var(--ink);
	}

	div {
		display: grid;
		gap: 0 1.25rem;
		padding-block: 0.5rem;
		border-bottom: 1px solid var(--line);
	}

	dt {
		font-weight: 700;
		padding-block: 0.25rem;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(9.75rem, 1fr));
		gap: 0 1rem;
	}

	a {
		display: block;
		padding-block: 0.25rem;
		text-decoration: none;
	}

	a:hover {
		text-decoration: underline;
	}

	.num {
		color: var(--ink-2);
		margin-left: 0.25rem;
		font-size: 0.875rem;
	}

	@media (min-width: 44rem) {
		div {
			grid-template-columns: 11rem 1fr;
		}

		ul {
			grid-template-columns: repeat(auto-fill, minmax(12.5rem, 1fr));
		}
	}
</style>
