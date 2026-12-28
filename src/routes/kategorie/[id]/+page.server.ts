import { error } from '@sveltejs/kit';
import { loadCatalog, referencedModels, soldoutLast } from '#lib/server/data.ts';

export async function entries() {
	return (await loadCatalog()).categories.map(({ id }) => ({ id }));
}

export async function load({ params }) {
	const { models, categories, parts } = await loadCatalog();
	const category = categories.find((c) => c.id === params.id);
	if (!category) error(404, 'Diese Teilegruppe gibt es im Verzeichnis nicht.');

	const own = soldoutLast(parts.filter((p) => p.categoryId === category.id));
	return {
		category,
		others: categories
			.filter((c) => c.id !== category.id)
			.map(({ id, name }) => ({ id, name })),
		models: referencedModels(models, own),
		parts: own
	};
}
