import type { WpPage } from './parse.ts';

const ORIGIN = 'https://plattenspieler-reparatur.de';
export const SOURCE_URL = `${ORIGIN}/thorens-ersatzteile/`;

async function get(url: string, attempts = 3): Promise<Response> {
	let lastError: unknown;
	for (let attempt = 1; attempt <= attempts; attempt++) {
		try {
			const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
			if (response.ok) return response;
			lastError = new Error(`HTTP ${response.status}`);
		} catch (error) {
			lastError = error;
		}
		if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
	}
	throw new Error(`Abruf fehlgeschlagen: ${url}`, { cause: lastError });
}

/** Übersichtsseite: nur ihre Navigation verrät, welche Unterseiten dazugehören. */
export async function fetchRootHtml(): Promise<string> {
	return (await get(SOURCE_URL)).text();
}

/** Alle Unterseiten in einer einzigen Anfrage über die WordPress-REST-API, in Menüreihenfolge. */
export async function fetchPages(slugs: string[]): Promise<WpPage[]> {
	const query = new URLSearchParams({
		slug: slugs.join(','),
		per_page: '100',
		_fields: 'slug,link,title,modified,content'
	});
	const pages: WpPage[] = await (await get(`${ORIGIN}/wp-json/wp/v2/pages?${query}`)).json();

	return slugs.map((slug) => {
		const page = pages.find((candidate) => candidate.slug === slug);
		if (!page) throw new Error(`Unterseite "${slug}" fehlt in der Antwort der Quellseite`);
		return page;
	});
}
