import { describe, expect, it } from 'vitest';
import { mockCatalog } from '#lib/dev/mock-catalog.ts';
import { buildIndex, canonical, matchModels, searchParts } from '#lib/search.ts';
import type { Model, Part } from '#lib/types.ts';

const { parts, models, categories } = mockCatalog;
const index = buildIndex(parts, models, categories);
const find = (query: string) => searchParts(index, query);
const titles = (query: string) => find(query).map((p) => p.title);
const names = (query: string) => matchModels(models, query).flatMap((g) => g.models.map((m) => m.name));

const make = (over: Partial<Part>): Part => ({
	id: 'x', title: 'Teil', description: '', articleNumbers: [], prices: [], availability: 'available',
	images: [], categoryId: 'c', modelIds: [], tonearmModelIds: [], tonearms: [], sourceUrl: '', ...over
});

describe('canonical', () => {
	it.each([
		['TD 126 MK III', 'td126mk3'],
		['td-126 mk3', 'td126mk3'],
		['TD126MKIII', 'td126mk3'],
		['TD160SMKV', 'td160smk5'],
		['TP-90', 'tp90'],
		['Fußdämpfer', 'fussdaempfer']
	])('%s', (input, expected) => expect(canonical(input)).toBe(expected));
});

describe('Teilesuche', () => {
	it('findet Wortteile und Umlaute', () => {
		expect(titles('haube')).toContain('Abdeckhaube TD126 MKI-III');
		expect(titles('GERÄTEFÜSSE')).toEqual(['Gerätefüße gedämpft']);
		expect(titles('geraetefuesse')).toEqual(['Gerätefüße gedämpft']);
	});

	it('verlangt alle Wörter', () => {
		expect(titles('riemen td126 mk3')).toEqual([
			'Riemengabel TD126 MKIII',
			'Antriebsriemen Original Thorens',
			// nur in der Beschreibung
			'Lifteinheit TD126/127/226/524 komplett revidiert'
		]);
		expect(find('riemen gibtsnicht')).toEqual([]);
	});

	it('kennt alle Schreibweisen der Modelle', () => {
		const expected = find('TD126MK3').map((p) => p.id);
		expect(expected.length).toBeGreaterThan(5);
		for (const query of ['td 126 mk3', 'TD-126 MKIII', 'td126 mk iii', '126mkiii', 'thorens td 126 mk 3'])
			expect(find(query).map((p) => p.id), query).toEqual(expected);
		expect(expected).not.toContain('thorens-gehaeuse-knopf-mode-thorens-td126-mki-ii-mit-pfeil');
	});

	it('verwechselt TD 160 nicht mit TD 1600 und 16 V', () => {
		expect(titles('td 160')).not.toContain('Tellerlager TD 1600');
		expect(titles('td 1600')).toEqual(['Tellerlager TD 1600']);
		expect(titles('td 16')).toContain('Zarge TD 160 Nussbaum');
		expect(titles('td 16')).not.toContain('Steckernetzteil 16V AC');
		expect(titles('td 16')).not.toContain('Einstellset TP90');
	});

	it('stellt Artikelnummern voran', () => {
		expect(titles('7646012')[0]).toBe('Taster lang komplett für TD316/318/320/321/520/521');
		expect(titles('Art:7646012')).toHaveLength(1);
		expect(titles('7646 012')).toHaveLength(1);
		expect(titles('76460')).toHaveLength(3);
		expect(titles('S830-53')).toEqual(['Tonarmrohr TP92']);
		const ranked = searchParts(
			buildIndex(
				[
					make({ id: 'text', description: 'ersetzt 4320024' }),
					make({ id: 'titel', title: 'Feder 4320024' }),
					make({ id: 'anfang', articleNumbers: ['4320024-B'] }),
					make({ id: 'genau', articleNumbers: ['4320024'], availability: 'soldout' })
				],
				[],
				[]
			),
			'4320024'
		);
		expect(ranked.map((p) => p.id)).toEqual(['genau', 'anfang', 'titel', 'text']);
	});

	it('zeigt Ausverkauftes bei gleichem Rang zuletzt', () => {
		const list = searchParts(
			buildIndex([make({ id: 'a', availability: 'soldout' }), make({ id: 'b' })], [], []),
			'teil'
		);
		expect(list.map((p) => p.id)).toEqual(['b', 'a']);
		expect(find('').at(-1)?.availability).toBe('soldout');
	});

	it('findet Tonarme, Teilegruppen und Dezimalzahlen', () => {
		expect(titles('tp 90')).toEqual(['Einstellset TP90']);
		expect(find('zubehör')).toHaveLength(3);
		expect(titles('zugfeder 0,5')).toHaveLength(1);
	});

	it('versteht englische Begriffe', () => {
		const shop = ['Antriebsriemen TD160', 'Staubschutzhaube TD160', 'Gerätefüße TD160', 'Netzteil TD160'].map(
			(title) => make({ id: title, title })
		);
		const own = buildIndex(shop, [], []);
		const first = (query: string) => searchParts(own, query).map((p) => p.title);
		expect(first('belt')).toEqual(['Antriebsriemen TD160']);
		expect(first('belts for TD 160')).toEqual(['Antriebsriemen TD160']);
		expect(first('dust cover')).toEqual(['Staubschutzhaube TD160']);
		expect(first('feet')).toEqual(['Gerätefüße TD160']);
		expect(first('power supply')).toEqual(['Netzteil TD160']);
		expect(first('constructor')).toEqual([]);
	});

	it('bleibt bei 1500 Teilen schnell', () => {
		const many = Array.from({ length: 1500 }, (_, i) => ({ ...parts[i % parts.length], id: String(i) }));
		const big = buildIndex(many, models, categories);
		searchParts(big, 'riemen');
		const start = performance.now();
		for (let i = 0; i < 10; i++) searchParts(big, 'riemen td 126 mk3');
		expect((performance.now() - start) / 10).toBeLessThan(30);
	});
});

describe('Plattenspielerauswahl', () => {
	it.each(['td126 mk3', '126mkiii', 'TD-126 MK III', 'td 126 mkiii'])('%s', (query) =>
		expect(names(query)[0]).toBe('TD 126 MKIII')
	);

	it('stellt den genauen Treffer voran', () => {
		expect(names('TD-160')[0]).toBe('TD 160');
		expect(names('160')).toEqual(expect.arrayContaining(['TD 160', 'TD 160 Super']));
		expect(names('26')).not.toContain('TD 126');
		expect(names('prestige')[0]).toBe('Prestige');
		expect(names('xyz')).toEqual([]);
		expect(names('')).toHaveLength(models.length);
	});

	it('nutzt Aliasse', () => {
		const model: Model = { id: 'a', name: 'TD 160 Super', series: 'TD 160er', aliases: ['TD160S'], tonearms: [], partCount: 1 };
		expect(matchModels([model], 'td 160s')).toHaveLength(1);
	});
});
