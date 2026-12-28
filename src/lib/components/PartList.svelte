<script lang="ts">
	import PartEntry from './PartEntry.svelte';
	import type { Part } from '#lib/types.ts';

	interface Props {
		parts: Part[];
		modelNames: Map<string, string>;
		/** Category.id → Name; weglassen, wenn die Teilegruppe schon als Überschrift dasteht */
		categoryNames?: Map<string, string>;
		currentModelId?: string;
		headingLevel?: 2 | 3;
	}
	let { parts, modelNames, categoryNames, currentModelId, headingLevel }: Props = $props();
</script>

<!-- role: Safari unterschlägt die Listensemantik bei list-style: none -->
<ul role="list">
	{#each parts as part (part.id)}
		<li>
			<PartEntry
				{part}
				{modelNames}
				{currentModelId}
				{headingLevel}
				categoryName={categoryNames?.get(part.categoryId)}
			/>
		</li>
	{/each}
</ul>

<style>
	ul {
		container-type: inline-size;
		border-top: 1px solid var(--ink);
	}

	li {
		border-bottom: 1px solid var(--line);
	}
</style>
