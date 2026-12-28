import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { cleanCategoryName, parsePage, parseSubpages, type RawPart, type WpPage } from './parse.ts';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const pages: WpPage[] = JSON.parse(fixture('pages.json'));

const page = (rendered: string): WpPage => ({
	slug: 'test',
	link: 'https://example.org/test/',
	title: { rendered: 'Thorens® Test' },
	modified: '2026-01-01T00:00:00',
	content: { rendered }
});
const parts = (html: string) => parsePage(page(html));
const img = (n: number) => `<img src="https://example.org/${n}.jpg" alt="">`;
const text = (p: RawPart) => `${p.title} ${p.description}`;

describe('Aufteilung in Teile', () => {
	it('trennt mehrere Teile je Absatz und teilt die Bilder', () => {
		const result = parts(
			`<p>Netzschalter TD126 Art:4182077 24.-EUR<br>Tachometer TD524 Art:4182111 38.-EUR<br>${img(1)}${img(2)}${img(1)}</p>`
		);
		expect(result.map((p) => p.title)).toEqual(['Netzschalter TD126', 'Tachometer TD524']);
		for (const p of result) expect(p.images).toEqual(['https://example.org/1.jpg', 'https://example.org/2.jpg']);
	});

	it('hält ein Teil mit Umbruch vor den Details zusammen', () => {
		const [part, ...rest] = parts('<p>Netzteil TD520/521<br>mit Spezialstecker, NOS Art:4150084n 49.-EUR</p>');
		expect(rest).toEqual([]);
		expect(part).toMatchObject({ title: 'Netzteil TD520/521', articleNumbers: ['4150084n'], prices: [{ amount: 49 }] });
		expect(part.description).toContain('Spezialstecker');
	});

	it('behält Preisvarianten als beschriftete Preise', () => {
		const [cable, ...a] = parts(
			'<p>Netzkabel für TPN2000<br>Ausführung gerade 12.-EUR<br>Ausführung gewinkelt 13.-EUR</p>'
		);
		expect(a).toEqual([]);
		expect(cable.prices).toEqual([
			{ amount: 12, label: 'Ausführung gerade' },
			{ amount: 13, label: 'Ausführung gewinkelt' }
		]);

		const [spacer, ...b] = parts('<p>Headshell Spacer für TP50<br>Set 3mm Spacer 9.-EUR<br>Set 6mm Spacer 9.-EUR</p>');
		expect(b).toEqual([]);
		expect(spacer.prices.map((p) => p.label)).toEqual(['Set 3mm Spacer', 'Set 6mm Spacer']);

		const [foot, ...c] = parts('<p>Gerätefuß TD160 19.-EUR<br>bei 2 Stück je 16.-EUR</p>');
		expect(c).toEqual([]);
		expect(foot.prices.map((p) => p.amount)).toEqual([19, 16]);
		expect(foot.prices[1].label).toContain('2 Stück');
	});

	it('hängt reine Bildabsätze an das vorige Teil', () => {
		const result = parts(`<p>Stroboskop TD115 35.-EUR</p><p>${img(7)}</p>`);
		expect(result).toHaveLength(1);
		expect(result[0].images).toEqual(['https://example.org/7.jpg']);
	});

	it('übernimmt AUSVERKAUFT aus dem Folgeabsatz', () => {
		const result = parts('<p>Stroboskop TD115 35.-EUR</p><p>(AUSVERKAUFT)</p>');
		expect(result.map((p) => p.availability)).toEqual(['soldout']);
	});

	it('verbindet Einleitung mit "– Variante" im Folgeabsatz', () => {
		const result = parts(
			'<p>Motor Berger Lahr RDM57<br>Eingesetzt bei TD280/ TD290/ TD325</p><p>– RDM57 12G mit Pulley Art:7895007 269.-EUR</p>'
		);
		expect(result).toHaveLength(1);
		expect(text(result[0])).toContain('TD280/ TD290/ TD325');
	});

	it('ignoriert reinen Infotext', () => {
		expect(
			parts(
				'<p>Achtung: Riemen bitte nie mit Fett in Berührung bringen!</p><p>Kleine Hauben: Versandkosten 11,50 Euro.</p>'
			)
		).toEqual([]);
	});

	it('zählt Reparaturen mit Preis', () => {
		const [part] = parts('<p>Reparatur PS800 Motorsteuerung mit kompletter Überholung 179.-EUR pauschal</p>');
		expect(part.title).toContain('Reparatur PS800');
		expect(part.prices).toEqual([{ amount: 179, label: 'pauschal' }]);
	});
});

describe('Preise', () => {
	it.each([
		['<del>19.- EUR</del> 14.-EUR', { amount: 14, original: 19 }],
		['Angebot: 7.-EUR', { amount: 7 }],
		['(UVP 499.-) 399.-EUR', { amount: 399 }],
		['1.290.- EUR', { amount: 1290 }],
		['3,50 EUR', { amount: 3.5 }]
	])('%s', (html, price) => {
		const [part, ...rest] = parts(`<p>Tonarmlift TP92 ${html}</p>`);
		expect(rest).toEqual([]);
		expect(part.prices).toHaveLength(1);
		expect(part.prices[0]).toMatchObject(price);
		if (!('original' in price)) expect(part.prices[0].original).toBeUndefined();
		expect(text(part)).not.toMatch(/EUR/);
	});
});

describe('Verfügbarkeit', () => {
	it.each([
		['49.-EUR', 'available'],
		['AUSVERKAUFT', 'soldout'],
		['49.-EUR (AUSVERKAUFT)', 'soldout'],
		['49.-EUR nicht mehr lieferbar', 'soldout'],
		['49.-EUR (letztes Stück)', 'last'],
		['49.-EUR letzter Satz', 'last'],
		['49.-EUR (nur noch 1 Set)', 'last'],
		['49.-EUR (noch 2 Stück)', 'last']
	])('%s -> %s', (html, expected) => {
		expect(parts(`<p>Headshell TP60 ${html}</p>`).map((p) => p.availability)).toEqual([expected]);
	});

	it('bleibt verfügbar, wenn nur eine Variante ausverkauft ist', () => {
		const result = parts('<p>Netzkabel TPN2000<br>Ausführung gerade AUSVERKAUFT<br>Ausführung gewinkelt 13.-EUR</p>');
		expect(result.map((p) => p.availability)).toEqual(['available']);
	});
});

describe('Artikelnummern und Texte', () => {
	it.each([
		['Art:7834355-10 oder 7855353', ['7834355-10', '7855353']],
		['Art:643017/7643070/7846025', ['643017', '7643070', '7846025']],
		['Art: 7832003', ['7832003']],
		['Art:S830-396', ['S830-396']],
		['Art:C1295054', ['C1295054']],
		['Art:TWGPE036W241551', ['TWGPE036W241551']]
	])('%s', (html, expected) => {
		const [part] = parts(`<p>Netzschalter TD126 ${html} 24.-EUR</p>`);
		expect(part.articleNumbers).toEqual(expected);
		expect(part.title).toBe('Netzschalter TD126');
	});

	it('dekodiert Entities und fasst Leerraum zusammen', () => {
		const [part] = parts('<p>Thorens&#174;&nbsp; Haube 440&#215;355mm &amp; Scharnier   99.-EUR</p>');
		expect(text(part)).toMatch(/440×355mm & Scharnier/);
		expect(text(part)).not.toMatch(/&\w+;|\u00a0|\s{2}/);
	});

	it('verliert keine Modelle aus langen Listen', () => {
		const models = ['TD146', 'TD147', 'TD160', 'TD166', 'TD280', 'TD290', 'TD316', 'TD318', 'TD320', 'TD321', 'TD2001', 'TD3001'];
		const [part] = parts(`<p>Steckernetzteil Original mit verstärkter Ausführung für ${models.join('/ ')} Art:4150060 29.-EUR</p>`);
		for (const m of models) expect(text(part)).toContain(m);
	});
});

describe('Kennungen und Links', () => {
	it('vergibt bei gleichen Titeln stabile, eindeutige ids', () => {
		const html = '<p>Druckfeder Art:4321001 2.-EUR</p><p>Druckfeder Art:4321002 3.-EUR</p>';
		expect(parts(html).map((p) => p.id)).toEqual(['test-druckfeder', 'test-druckfeder-2']);
		expect(parts(html)).toEqual(parts(html));
	});

	it('kodiert Sonderzeichen des Textfragments', () => {
		const [part] = parts('<p>AC-Buchse, eckig &amp; NOS 12.-EUR</p>');
		const encoded = part.sourceUrl.split('#:~:text=')[1];
		expect(part.sourceUrl).toMatch(/^https:\/\/example\.org\/test\/#:~:text=/);
		expect(encoded).toMatch(/^AC%2DBuchse%2C%20eckig/);
		expect(encoded).not.toMatch(/[-,&]/);
	});

	it('unterscheidet gleich beginnende Zeilen', () => {
		const urls = parts('<p>Riemen für TD 160 lang 9.-EUR</p><p>Riemen für TD 160 kurz 8.-EUR</p>').map((p) => p.sourceUrl);
		expect(new Set(urls).size).toBe(2);
	});
});

describe('Navigation und Kategorien', () => {
	it('findet genau die 14 Unterseiten', () => {
		expect(parseSubpages(fixture('root.html')).sort()).toEqual(pages.map((p) => p.slug).sort());
	});

	it('meldet eine fehlende Navigation', () => {
		expect(() => parseSubpages('<nav><ul><li><a href="/x/">X</a></li></ul></nav>')).toThrow(/Thorens Ersatzteile/);
	});

	it.each([
		['Thorens® Antrieb', 'Antrieb'],
		['Thorens&#174; Innere Teile', 'Innere Teile'],
		['Thorens Reference Prestige', 'Reference Prestige'],
		['Restek', 'Restek'],
		['Reference II Rolf Kelch', 'Reference II Rolf Kelch']
	])('%s -> %s', (title, name) => expect(cleanCategoryName(title)).toBe(name));
});

describe('echte Seiten', () => {
	const parsed = pages.map((p) => ({ page: p, parts: parsePage(p) }));
	const all = parsed.flatMap((p) => p.parts);

	/** grobe Untergrenzen: fällt eine Seite darunter, hat sich der Aufbau geändert */
	const minimum: Record<string, number> = {
		'thorens-antrieb': 230,
		'thorens-tonarm': 330,
		'thorens-gehaeuse': 240,
		'thorens-elektronik': 210,
		'thorens-innere-teile': 120,
		'thorens-subchassis': 100
	};

	it.each(parsed.map((p) => [p.page.slug, p.parts.length]))('%s: %i Teile', (slug, count) => {
		expect(count).toBeGreaterThanOrEqual(minimum[slug] ?? 3);
		expect(count).toBeLessThan(500);
	});

	it('erfasst über 95 % der EUR-Beträge', () => {
		let total = 0;
		let found = 0;
		for (const { page, parts } of parsed) {
			const amounts = parts.flatMap((p) => p.prices.flatMap((x) => [x.amount, x.original]));
			const plain = parse(page.content.rendered.replace(/<br[^>]*>|<\/(?:p|li|h\d)>/g, '\n')).text;
			for (const [, raw] of plain.matchAll(/(\d[\d.]*(?:,\d+)?)\s*[.,]?\s?-?\s*(?:€|EUR|Euro)/g)) {
				const amount = Number(raw.replace(/\.(?=\d{3})/g, '').replace(/\.$/, '').replace(',', '.'));
				total++;
				// jeder Betrag zählt nur einmal
				const at = amounts.indexOf(amount);
				if (at >= 0) {
					found++;
					amounts.splice(at, 1);
				}
			}
		}
		expect(total).toBeGreaterThan(1500);
		expect(found / total).toBeGreaterThan(0.95);
	});

	it('liefert eindeutige ids und Links sowie saubere Texte', () => {
		expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
		expect(new Set(all.map((p) => p.sourceUrl)).size).toBe(all.length);
		for (const p of all) {
			expect(p.title).toMatch(/\S/);
			expect(p.title).not.toMatch(/\d\s*\.?-?\s*EUR\b|\bArt:|[\s,:;(–-]$/);
			expect(text(p)).not.toMatch(/&(?:nbsp|amp|#\d+);|\u00a0/);
			for (const src of p.images) expect(src).toMatch(/^https?:\/\//);
			expect(p.prices.length > 0 || p.articleNumbers.length > 0 || p.availability === 'soldout').toBe(true);
		}
	});
});

it('übernimmt geschützte Leerzeichen zeichengenau in den Direktlink', () => {
	const [part] = parsePage({
		slug: 'test',
		link: 'https://example.org/test/',
		title: { rendered: 'Test' },
		modified: '2026-01-01T00:00:00',
		content: { rendered: '<p><strong>Druckfeder&nbsp; </strong>Art:4321032&nbsp; <strong>4.-EUR</strong></p>' }
	});
	expect(decodeURIComponent(part.sourceUrl.split('text=')[1])).toMatch(/^Druckfeder\u00a0 Art:4321032/);
});
