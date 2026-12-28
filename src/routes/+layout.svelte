<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import favicon from '#lib/assets/favicon.svg';
	import LanguageSwitch from '#lib/components/LanguageSwitch.svelte';
	import SiteFooter from '#lib/components/SiteFooter.svelte';
	import { href } from '#lib/i18n.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { wishlist } from '#lib/wishlist.svelte.ts';
	import type { LayoutProps } from './$types';

	const REPO = 'https://github.com/DavidM42/plattenspieler-reparatur-catalog';

	let { data, children }: LayoutProps = $props();

	onMount(() => {
		// 404.html gibt es nur einmal, die Sprache steht dort erst im Browser fest
		document.documentElement.lang = getLocale();
		return wishlist.connect();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<noscript>
		<style>
			.description { display: block !important; }
			.needs-js { display: none !important; }
		</style>
	</noscript>
</svelte:head>

<a class="skip" href="#inhalt">{m.skip_to_content()}</a>

<header>
	<div class="wrap bar">
		<a class="brand" href={href('/')}>{m.site_name()}</a>
		<p>{m.site_tagline()}</p>
		<div class="actions">
			<a class="list num needs-js" href={href('/merkliste')}
				>{m.wishlist()}{#if wishlist.count}{' '}<strong>{wishlist.count}</strong>{/if}</a
			>
			<a href={REPO} target="_blank" rel="noopener">GitHub<span class="sr-only"> ({m.new_tab()})</span></a>
			<LanguageSwitch />
		</div>
	</div>
	<div class="strobe" aria-hidden="true"></div>
</header>

<p class="sr-only" role="status">{wishlist.message}</p>

<main id="inhalt" class="wrap" tabindex="-1">
	{@render children()}
</main>

<SiteFooter generatedAt={data?.generatedAt} sourceUrl={data?.sourceUrl} />


<style>
	.skip {
		position: absolute;
		left: 1rem;
		top: -4rem;
		z-index: 20;
		padding: 0.5rem 1rem;
		background: var(--field);
		color: var(--ink);
	}

	.skip:focus {
		top: 0.5rem;
	}

	header {
		background: var(--deck);
		color: var(--on-deck);
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.125rem 1.25rem;
		padding-block: 0.875rem 0.75rem;
	}

	.brand {
		font-size: 1.25rem;
		font-weight: 700;
		letter-spacing: -0.01em;
		text-decoration: none;
	}

	.brand:hover {
		color: var(--on-deck);
		text-decoration: underline;
	}

	.actions {
		display: flex;
		align-items: baseline;
		gap: 1.25rem;
		margin-left: auto;
	}

	.list {
		padding-block: 0.125rem;
	}

	.actions > a:hover {
		color: var(--on-deck);
		text-decoration-thickness: 2px;
	}

	.list strong {
		display: inline-block;
		min-width: 1.5rem;
		margin-left: 0.25rem;
		padding-inline: 0.375rem;
		background: var(--strobe);
		border-radius: var(--radius);
		color: #15181a;
		text-align: center;
	}

	header :focus-visible {
		outline-color: var(--strobe);
	}

	.bar p {
		color: var(--on-deck-2);
		font-size: 0.875rem;
	}

	/* Stroboskopmarken vom Tellerrand: vier Reihen für 33 und 45 U/min bei 50 und 60 Hz */
	.strobe {
		height: 14px;
		background: var(--strobe);
		mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='360' height='14'%3E%3Cg stroke='%23000' stroke-width='2'%3E%3Cpath d='M0 1h360' stroke-dasharray='5 5'/%3E%3Cpath d='M0 4.5h360' stroke-dasharray='6 6'/%3E%3Cpath d='M0 8h360' stroke-dasharray='7.5 7.5'/%3E%3Cpath d='M0 11.5h360' stroke-dasharray='9 9'/%3E%3C/g%3E%3C/svg%3E")
			repeat-x;
	}

	main {
		padding-top: 1.5rem;
	}

	main:focus {
		outline: none;
	}
</style>
