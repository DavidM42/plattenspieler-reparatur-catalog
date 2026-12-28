import { loadCatalog } from '#lib/server/data.ts';

export async function load() {
	const { categories } = await loadCatalog();
	return { categories: categories.map(({ id, name }) => ({ id, name })) };
}
