import { json } from '@sveltejs/kit';
import { loadCatalog } from '#lib/server/data.ts';

export const prerender = true;

export async function GET() {
	const { generatedAt, parts } = await loadCatalog();
	return json({ generatedAt, parts });
}
