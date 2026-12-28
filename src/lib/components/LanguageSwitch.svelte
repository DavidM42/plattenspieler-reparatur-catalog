<script lang="ts">
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, locales, localizeHref } from '#lib/paraglide/runtime.js';

	const NAMES = { de: 'Deutsch', en: 'English' };
	const current = getLocale();

	// Suche und Filter stehen in der Adresse, sind beim Vorrendern aber unbekannt
	function keepState(event: MouseEvent & { currentTarget: HTMLAnchorElement }) {
		event.currentTarget.search = location.search;
		event.currentTarget.hash = location.hash;
	}
</script>

<nav aria-label={m.language()}>
	{#each locales as locale (locale)}
		<!-- Neuladen, damit wirklich jeder Text und <html lang> wechselt -->
		<a
			href={localizeHref(page.url.pathname, { locale })}
			lang={locale}
			hreflang={locale}
			aria-label={NAMES[locale]}
			title={NAMES[locale]}
			aria-current={locale === current ? 'true' : undefined}
			data-sveltekit-reload
			onclick={keepState}>{locale.toUpperCase()}</a
		>
	{/each}
</nav>

<style>
	nav {
		display: flex;
		border: 1px solid var(--on-deck-2);
		border-radius: var(--radius);
		font-size: 0.875rem;
		line-height: 1.5rem;
	}

	a {
		min-width: 2.25rem;
		padding: 0.125rem 0.5rem;
		text-align: center;
		text-decoration: none;
	}

	a:hover {
		color: var(--on-deck);
		text-decoration: underline;
	}

	a[aria-current] {
		background: var(--on-deck);
		color: var(--deck);
		font-weight: 700;
	}
</style>
