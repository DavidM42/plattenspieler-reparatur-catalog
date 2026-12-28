import { error } from '@sveltejs/kit';
import { fitsModel, hasNoModel } from '#lib/search.ts';
import { loadCatalog, referencedModels, soldoutLast } from '#lib/server/data.ts';

export async function entries() {
	return (await loadCatalog()).models.map(({ id }) => ({ id }));
}

export async function load({ params }) {
	const { models, categories, parts } = await loadCatalog();
	const model = models.find((m) => m.id === params.id);
	if (!model) error(404, 'Diesen Plattenspieler gibt es im Verzeichnis nicht.');

	const own = soldoutLast(parts.filter((p) => fitsModel(p, model.id)));
	const used = new Set(own.map((p) => p.categoryId));
	return {
		model: { id: model.id, name: model.name, series: model.series, tonearms: model.tonearms },
		siblings: models
			.filter((m) => m.series === model.series && m.id !== model.id)
			.map(({ id, name }) => ({ id, name })),
		categories: categories.filter((c) => used.has(c.id)).map(({ id, name }) => ({ id, name })),
		models: referencedModels(models, own),
		parts: own,
		withoutModel: parts.filter(hasNoModel).length
	};
}
