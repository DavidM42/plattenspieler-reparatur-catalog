import { loadCatalog } from '#lib/server/data.ts';

export const prerender = true;
// ergibt modell/td-180/index.html, das liefert GitHub Pages ohne Sonderregeln aus
export const trailingSlash = 'always';

export async function load() {
	const { generatedAt, sourceUrl } = await loadCatalog();
	return { generatedAt, sourceUrl };
}
