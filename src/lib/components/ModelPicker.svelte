<script lang="ts">
	import { tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { matchModels } from '#lib/search.ts';
	import { partCount } from '#lib/format.ts';
	import type { Model } from '#lib/types.ts';

	interface Props {
		models: Model[];
		/** gewählte Model.id, '' = alle */
		value: string;
		onchange: (id: string) => void;
	}
	let { models, value, onchange }: Props = $props();

	const uid = $props.id();
	const selected = $derived(models.find((x) => x.id === value));

	let input = $state<HTMLInputElement>();
	let list = $state<HTMLElement>();
	let open = $state(false);
	/** null = nicht in Bearbeitung, das Feld zeigt die Auswahl */
	let draft = $state<string | null>(null);
	let active = $state(-1);

	const text = $derived(draft ?? selected?.name ?? '');
	const groups = $derived(matchModels(models, draft ?? ''));
	const options = $derived(groups.flatMap((g) => g.models));
	const positions = $derived(new Map(options.map((x, i) => [x.id, i])));

	async function show(index: number) {
		open = true;
		active = index;
		await tick();
		list?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' });
	}

	function close() {
		open = false;
		draft = null;
		active = -1;
	}

	function choose(id: string) {
		close();
		if (id !== value) onchange(id);
	}

	function edit(event: Event & { currentTarget: HTMLInputElement }) {
		draft = event.currentTarget.value;
		// beim Tippen ist der beste Treffer schon markiert, Enter genügt
		show(draft.trim() && options.length ? 0 : -1);
		if (list) list.scrollTop = 0;
	}

	function keydown(event: KeyboardEvent) {
		const last = options.length - 1;
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			const down = event.key === 'ArrowDown';
			if (!open) show(positions.get(value) ?? (down ? 0 : last));
			else if (last >= 0) show(down ? (active >= last ? 0 : active + 1) : active <= 0 ? last : active - 1);
		} else if (event.key === 'Enter' && open) {
			event.preventDefault();
			if (options[active]) choose(options[active].id);
			else if (draft === '') choose('');
		} else if (event.key === 'Escape' && open) {
			event.preventDefault();
			close();
		}
	}

	function blur() {
		// geleertes Feld heißt "alle", angefangene Eingabe wird verworfen
		if (draft !== null && !draft.trim()) choose('');
		else close();
	}

	function clear() {
		choose('');
		input?.focus();
	}
</script>

<div class="picker">
	<label for="{uid}-input">{m.turntable()}</label>
	<div class="field">
		<input
			bind:this={input}
			id="{uid}-input"
			type="text"
			role="combobox"
			aria-expanded={open}
			aria-controls="{uid}-list"
			aria-autocomplete="list"
			aria-activedescendant={open && options[active] ? `${uid}-${options[active].id}` : undefined}
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			placeholder={m.picker_placeholder()}
			value={text}
			oninput={edit}
			onkeydown={keydown}
			onfocus={(e) => e.currentTarget.select()}
			onclick={() => !open && show(positions.get(value) ?? -1)}
			onblur={blur}
		/>
		{#if selected}
			<button type="button" onclick={clear} aria-label={m.picker_clear({ model: selected.name })}>
				<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>
			</button>
		{:else}
			<svg class="chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 6l5 5 5-5" /></svg>
		{/if}
	</div>

	<div class="popup" hidden={!open}>
		<!-- mousedown abfangen, damit das Eingabefeld den Fokus behält -->
		<div
			bind:this={list}
			id="{uid}-list"
			class="list"
			role="listbox"
			aria-label={m.turntables()}
			tabindex="-1"
			onmousedown={(e) => e.preventDefault()}
		>
			{#if open}
				{#each groups as group, g (group.series)}
					<div role="group" aria-labelledby="{uid}-group-{g}">
						<div class="series" id="{uid}-group-{g}" role="presentation">{group.series}</div>
						{#each group.models as model (model.id)}
							<!-- Tastatur läuft über das Eingabefeld (aria-activedescendant) -->
							<!-- svelte-ignore a11y_click_events_have_key_events -->
							<div
								id="{uid}-{model.id}"
								class="option"
								role="option"
								tabindex="-1"
								aria-selected={model.id === value}
								data-active={positions.get(model.id) === active ? '' : undefined}
								onclick={() => choose(model.id)}
							>
								<span>{model.name}</span>
								<span class="count num" aria-hidden="true">{model.partCount}</span><span class="sr-only">{partCount(model.partCount)}</span>
							</div>
						{/each}
					</div>
				{/each}
			{/if}
		</div>
		{#if open && !options.length}
			<p class="none">{m.picker_none()}</p>
		{/if}
	</div>
	<p class="sr-only" role="status">
		{#if open && draft}{m.picker_matches({ n: options.length })}{/if}
	</p>
</div>

<style>
	.picker,
	.field {
		position: relative;
	}

	label {
		display: block;
		margin-bottom: 0.25rem;
		font-weight: 700;
	}

	input {
		padding-right: 2.75rem;
	}

	button,
	.chevron {
		position: absolute;
		right: 0;
		top: 0;
	}

	button {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		background: none;
		border: 0;
		cursor: pointer;
	}

	button:hover {
		color: var(--accent);
	}

	.chevron {
		margin: 0.875rem;
		pointer-events: none;
	}

	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.75;
	}

	.popup {
		position: absolute;
		z-index: 10;
		inset: calc(100% + 0.25rem) 0 auto;
		background: var(--field);
		border: 1px solid var(--ink-2);
		border-radius: var(--radius);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.22);
	}

	.popup[hidden] {
		display: none;
	}

	.list {
		max-height: min(24rem, 55vh);
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.series {
		position: sticky;
		top: 0;
		padding: 0.25rem 0.75rem;
		background: var(--plate);
		color: var(--ink);
		font-size: 0.875rem;
	}

	.option {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.5rem 0.75rem;
		scroll-margin-top: 2rem;
		cursor: pointer;
	}

	.option:hover {
		background: var(--bg);
	}

	.option[aria-selected='true'] {
		font-weight: 700;
	}

	.option[data-active] {
		background: var(--accent);
		color: var(--on-accent);
	}

	.count {
		color: var(--ink-2);
		font-weight: 400;
	}

	[data-active] .count {
		color: inherit;
	}

	.none {
		padding: 0.75rem;
		color: var(--ink-2);
	}
</style>
