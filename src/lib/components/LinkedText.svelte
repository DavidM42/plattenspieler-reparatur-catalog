<!-- Übersetzter Satz mit Links: "Siehe [die Seite] dort." – je [ ] ein Eintrag in `links` -->
<script lang="ts">
	import type { HTMLAnchorAttributes } from 'svelte/elements';

	let { text, links }: { text: string; links: HTMLAnchorAttributes[] } = $props();
	const pieces = $derived(text.split(/\[([^\]]*)\]/));
</script>

{#each pieces as piece, i (i)}{#if i % 2}<a {...links[(i - 1) / 2]}>{piece}</a>{:else}{piece}{/if}{/each}
