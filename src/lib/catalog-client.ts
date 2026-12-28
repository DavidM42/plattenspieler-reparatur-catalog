import { resolve } from '$app/paths';
import { buildIndex, type CategoryRef, type ModelRef, type SearchIndex } from '#lib/search.ts';
import type { Part } from '#lib/types.ts';

// Nur im Browser benutzt; bleibt über Seitenwechsel erhalten, damit "Zurück" sofort wieder Treffer zeigt.
let parts: Part[] | undefined;
let cached: SearchIndex | undefined;

export const cachedIndex = () => cached;

export async function loadIndex(models: ModelRef[], categories: CategoryRef[]): Promise<SearchIndex> {
	if (cached) return cached;
	return (cached = buildIndex(await loadParts(), models, categories));
}

export async function loadParts(): Promise<Part[]> {
	if (parts) return parts;
	const response = await fetch(resolve('/katalog.json'));
	if (!response.ok) throw new Error(`katalog.json: ${response.status}`);
	return (parts = ((await response.json()) as { parts: Part[] }).parts);
}
