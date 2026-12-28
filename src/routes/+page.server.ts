import { loadCatalog } from '#lib/server/data.ts';
import { buildIndex, hasNoModel, searchParts } from '#lib/search.ts';

/** seltener genannte Tonarme findet die Suche, in der Übersicht wären sie nur Rauschen */
const MIN_TONEARM_PARTS = 3;

export async function load() {
	const { models, categories, parts } = await loadCatalog();

	// MK-Versionen zusammenfassen; gezählt wird mit derselben Suche, auf die der Link führt
	const index = buildIndex(parts, models, categories);
	const names = new Set(parts.flatMap((p) => p.tonearms.map((t) => t.replace(/ (?:MK|SQ|RB).*$/, ''))));
	const tonearms = [...names]
		.map((name) => ({ name, partCount: searchParts(index, name).length }))
		.filter((t) => t.partCount >= MIN_TONEARM_PARTS)
		.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));

	return {
		models,
		categories: categories.map(({ id, name, partCount }) => ({ id, name, partCount })),
		tonearms,
		total: parts.length,
		withoutModel: parts.filter(hasNoModel).length
	};
}
