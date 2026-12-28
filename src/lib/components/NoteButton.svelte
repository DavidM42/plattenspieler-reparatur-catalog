<script lang="ts">
	import { tick } from 'svelte';
	import QuantityStepper from './QuantityStepper.svelte';
	import { href } from '#lib/i18n.ts';
	import { m } from '#lib/paraglide/messages.js';
	import type { Part } from '#lib/types.ts';
	import { wishlist } from '#lib/wishlist.svelte.ts';

	let { part }: { part: Part } = $props();

	const entries = $derived(wishlist.entries(part.id));
	let button = $state<HTMLButtonElement>();
	let stepper = $state<QuantityStepper>();

	// Knopf und Mengenfeld ersetzen einander, der Tastaturfokus soll mitgehen
	async function add() {
		wishlist.add(part);
		await tick();
		stepper?.focus();
	}
	async function remove() {
		wishlist.remove(entries[0]);
		await tick();
		button?.focus({ preventScroll: true });
	}
</script>

<div class="note needs-js">
	{#if !entries.length}
		<button bind:this={button} type="button" class="button" onclick={add}
			>{m.note_part()}<span class="sr-only">: <span lang="de">{part.title}</span></span></button
		>
	{:else if entries.length === 1}
		<QuantityStepper
			bind:this={stepper}
			value={entries[0].quantity}
			label={part.title}
			onchange={(n) => wishlist.setQuantity(entries[0], n)}
			onremove={remove}
		/>
		{#if part.prices.length > 1}
			<a href={href('/merkliste')}>{m.choose_variant()}</a>
		{/if}
	{:else}
		<a href={href('/merkliste')}>{m.variants_noted({ count: entries.length })}</a>
	{/if}
</div>

<style>
	.note {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.75rem;
		margin-top: 0.5rem;
		font-size: 0.875rem;
	}

	.button {
		min-height: 2.25rem;
		padding-inline: 0.875rem;
	}
</style>
