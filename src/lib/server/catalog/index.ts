import type { Catalog, Category, Part } from '#lib/types.ts';
import { modelsViaTonearm, tonearmsOfModel } from './tonearms.ts';
import { buildModels, detectModels, detectTonearms } from './models.ts';
import { cleanCategoryName, parsePage, parseSubpages } from './parse.ts';
import { fetchPages, fetchRootHtml, SOURCE_URL } from './source.ts';

/** Darunter gilt die Indizierung als kaputt, z. B. nach einem Umbau der Quellseite. */
const MIN_PARTS = 500;

/** Innerhalb eines Prozesses (Build oder Dev-Server) nur einmal abrufen. */
const TTL_MS = 10 * 60 * 1000;

let cached: { at: number; catalog: Promise<Catalog> } | undefined;

export function getCatalog(): Promise<Catalog> {
	if (cached && Date.now() - cached.at < TTL_MS) return cached.catalog;

	const entry = { at: Date.now(), catalog: buildCatalog() };
	cached = entry;
	// Fehlversuche nicht cachen
	entry.catalog.catch(() => {
		if (cached === entry) cached = undefined;
	});
	return entry.catalog;
}

async function buildCatalog(): Promise<Catalog> {
	const slugs = parseSubpages(await fetchRootHtml());
	const pages = await fetchPages(slugs);

	const parts: Part[] = [];
	const categories: Category[] = [];

	for (const page of pages) {
		const pageParts = parsePage(page).map((raw): Part => {
			const text = `${raw.title}\n${raw.description}`;
			const modelIds = detectModels(text, { categoryId: page.slug });
			const tonearms = detectTonearms(text);
			return {
				...raw,
				modelIds,
				tonearms,
				tonearmModelIds: modelsViaTonearm({ tonearms, modelIds, categoryId: page.slug })
			};
		});
		parts.push(...pageParts);
		if (pageParts.length > 0) {
			categories.push({
				id: page.slug,
				name: cleanCategoryName(page.title.rendered),
				sourceUrl: page.link,
				modified: page.modified,
				partCount: pageParts.length
			});
		}
	}

	// Lieber den Build abbrechen, dann bleibt die alte Seite online, als einen leeren Katalog zeigen
	if (parts.length < MIN_PARTS) {
		throw new Error(
			`Nur ${parts.length} Teile gefunden (erwartet: mindestens ${MIN_PARTS}). Aufbau der Quellseite geändert?`
		);
	}

	const counts = new Map<string, number>();
	for (const part of parts) {
		for (const id of [...part.modelIds, ...part.tonearmModelIds])
			counts.set(id, (counts.get(id) ?? 0) + 1);
	}

	return {
		generatedAt: new Date().toISOString(),
		sourceUrl: SOURCE_URL,
		categories,
		models: buildModels(counts, tonearmsOfModel),
		parts
	};
}
