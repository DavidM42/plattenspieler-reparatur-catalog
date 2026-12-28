<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { MAX_QUANTITY } from '#lib/wishlist.svelte.ts';

	interface Props {
		value: number;
		/** Teilename für die Beschriftung */
		label: string;
		onchange: (value: number) => void;
		/** Minus bei 1 entfernt den Eintrag; ohne Angabe ist es dort gesperrt */
		onremove?: () => void;
	}
	let { value, label, onchange, onremove }: Props = $props();

	let plus = $state<HTMLButtonElement>();
	export function focus() {
		plus?.focus({ preventScroll: true });
	}
</script>

<div class="stepper" role="group" aria-label={m.quantity_of({ part: label })}>
	<button
		type="button"
		disabled={value <= 1 && !onremove}
		aria-label={value <= 1 && onremove ? m.remove_from_list() : m.one_less()}
		onclick={() => (value <= 1 ? onremove?.() : onchange(value - 1))}>−</button
	>
	<input
		class="num"
		type="text"
		inputmode="numeric"
		aria-label={m.quantity()}
		{value}
		onfocus={(e) => e.currentTarget.select()}
		onchange={(e) => {
			const next = Number.parseInt(e.currentTarget.value, 10);
			if (next >= 1) onchange(next);
			// ungültige oder gekappte Eingaben zurücksetzen
			e.currentTarget.value = String(next >= 1 ? Math.min(next, MAX_QUANTITY) : value);
		}}
	/>
	<button
		bind:this={plus}
		type="button"
		disabled={value >= MAX_QUANTITY}
		aria-label={m.one_more()}
		onclick={() => onchange(value + 1)}>+</button
	>
</div>

<style>
	.stepper {
		display: inline-flex;
		background: var(--field);
		border: 1px solid var(--line-strong);
		border-radius: var(--radius);
	}

	button {
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		background: none;
		border: 0;
		font-size: 1.125rem;
		line-height: 1;
		cursor: pointer;
	}

	button:hover:not(:disabled) {
		color: var(--accent);
	}

	button:disabled {
		color: var(--line-strong);
		cursor: default;
	}

	.stepper input[type='text'] {
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		border: 0;
		border-inline: 1px solid var(--line);
		border-radius: 0;
		text-align: center;
	}
</style>
