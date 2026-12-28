import type { Catalog, Model, Part } from '#lib/types.ts';
import { getCatalog } from '#lib/server/catalog/index.ts';

/** Einzige Datenquelle aller Routen. MOCK_CATALOG=1 liefert Beispieldaten ohne Netzzugriff. */
export async function loadCatalog(): Promise<Catalog> {
	if (process.env.MOCK_CATALOG) return (await import('#lib/dev/mock-catalog.ts')).mockCatalog;
	return getCatalog();
}

/** Nur die Modelle, die in den Teilen vorkommen (Id und Name genügen für die Links) */
export function referencedModels(models: Model[], parts: Part[]): Pick<Model, 'id' | 'name'>[] {
	const ids = new Set(parts.flatMap((p) => [...p.modelIds, ...p.tonearmModelIds]));
	return models.filter((m) => ids.has(m.id)).map(({ id, name }) => ({ id, name }));
}

/** Ausverkauftes ans Ende, sonst Reihenfolge der Quelle */
export function soldoutLast(parts: Part[]): Part[] {
	return parts.toSorted(
		(a, b) => Number(a.availability === 'soldout') - Number(b.availability === 'soldout')
	);
}
