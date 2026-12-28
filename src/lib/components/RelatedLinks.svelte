<script lang="ts">
	interface Props {
		label: string;
		links: { href: string; name: string }[];
	}
	let { label, links }: Props = $props();
</script>

{#if links.length}
	<nav aria-label={label}>
		<span class="muted">{label}:</span>
		{#each links as link (link.href)}
			<a href={link.href}>{link.name}</a>
		{/each}
	</nav>
{/if}

<style>
	nav {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.875rem;
		margin-top: 0.5rem;
		font-size: 0.9375rem;
	}

	a {
		padding-block: 0.125rem;
	}
</style>
