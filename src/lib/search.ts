/** Suche über Teile und Plattenspieler. Reine Funktionen, laufen auf Server und Client. */
import { alternatives } from '#lib/synonyms.ts';
import type { Category, Model, Part } from '#lib/types.ts';

export type ModelRef = Pick<Model, 'id' | 'name'> & { aliases?: string[] };
/** passt direkt oder über den Tonarm */
export const fitsModel = (part: Part, modelId: string) =>
	part.modelIds.includes(modelId) || part.tonearmModelIds.includes(modelId);
export const hasNoModel = (part: Part) => !part.modelIds.length && !part.tonearmModelIds.length;

export type CategoryRef = Pick<Category, 'id' | 'name'>;

interface Entry {
	part: Part;
	/** Artikelnummern ohne Trennzeichen */
	articles: string[];
	title: string;
	/** Plattenspieler, Tonarme und Teilegruppe */
	context: string;
	/** Beschreibung und Artikelnummern (für Teiltreffer mitten in der Nummer) */
	rest: string;
}

export interface SearchIndex {
	entries: Entry[];
	/** bekannte Gerätebezeichnungen, mit und ohne Präfix: "td126", "126", "tp16" */
	numbers: Set<string>;
}

interface Term {
	text: string;
	pattern: RegExp;
	/** darf als Anfang einer Artikelnummer gewertet werden */
	articlePrefix: boolean;
}

// Gerätepräfixe, die mit der folgenden Zahl eine Einheit bilden
const PREFIX = 'td|tp|tcd|tda|tdw|tta|ttp|tia|tnf|tra|trt|tpf|tpo|tvs|tsd|emt';
const PREFIX_GAP = new RegExp(`(?<![a-z])(${PREFIX})[\\s-]+(?=\\d)`, 'g');
const DEVICE = new RegExp(`^(${PREFIX})(\\d+)(.*)$`);
const ONLY_PREFIX = new RegExp(`^(${PREFIX})$`);
const ROMAN: Record<string, string> = {
	i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8'
};
const STOPWORDS = new Set(
	'thorens fuer und der die das von art nr artnr artikelnummer for and the with of turntable turntables'.split(' ')
);

function fold(text: string): string {
	return text
		.toLowerCase()
		.replaceAll('ä', 'ae')
		.replaceAll('ö', 'oe')
		.replaceAll('ü', 'ue')
		.replaceAll('ß', 'ss')
		.replaceAll('×', 'x')
		.normalize('NFKD')
		.replace(/[\u0300-\u036f®™\u00ad]/g, '');
}

/** Vereinheitlicht Schreibweisen: "TD 126 MK III", "td-126 mk3" und "TD126MKIII" → "td126mk3" */
export function canonical(text: string): string {
	return fold(text)
		.replace(PREFIX_GAP, '$1')
		.replace(
			/(?:(?<![a-z])|(?<=\d[a-z]{1,2}))mk[\s.-]*(viii|vii|vi|v|iv|iii|ii|i|\d)(?![a-z\d])/g,
			(_, n: string) => `mk${ROMAN[n] ?? n}`
		)
		.replace(/(\d[a-z]{0,2})[\s-]+(?=mk\d)/g, '$1');
}

/** Satzzeichen weg, Dezimalzahlen bleiben erhalten ("5,25" → "5.25") */
function compact(text: string): string {
	return text.replace(/(?<=\d)[.,](?=\d)/g, '\u0001').replace(/[^a-z0-9\u0001]/g, '').replaceAll('\u0001', '.');
}

function haystack(text: string): string {
	const words = canonical(text).split(/\s+/);
	const out: string[] = [];
	for (const word of words) {
		const parts = word
			.replace(/(?<=\d)[.,](?=\d)/g, '\u0001')
			.split(/[^a-z0-9\u0001]+/)
			.filter(Boolean);
		out.push(...parts);
		// "Start/Stop" zusätzlich als "startstop"; Zahlenreihen wie 145/146 nicht verkleben
		if (parts.length > 1 && !/\d[^a-z0-9]+\d/.test(word)) out.push(parts.join(''));
	}
	return out.join(' ').replaceAll('\u0001', '.');
}

export function buildIndex(
	parts: Part[],
	models: ModelRef[],
	categories: CategoryRef[]
): SearchIndex {
	const numbers = new Set<string>();
	const remember = (text: string) => {
		for (const word of text.split(' ')) {
			const device = DEVICE.exec(word);
			if (device) numbers.add(device[1] + device[2]).add(device[2]);
		}
	};

	const modelText = new Map<string, string>();
	for (const model of models) {
		const text = [...new Set([model.name, ...(model.aliases ?? [])].map(haystack))].join(' ');
		modelText.set(model.id, text);
		remember(text);
	}
	const categoryText = new Map(categories.map((c) => [c.id, haystack(c.name)]));

	const entries = parts.map((part): Entry => {
		const tonearms = haystack(part.tonearms.join(' | '));
		remember(tonearms);
		return {
			part,
			articles: part.articleNumbers.map((a) => compact(fold(a))),
			title: haystack(part.title),
			context: [
				...[...part.modelIds, ...part.tonearmModelIds].map((id) => modelText.get(id) ?? ''),
				tonearms,
				categoryText.get(part.categoryId) ?? ''
			].join(' '),
			rest: `${haystack(part.description)} ${part.articleNumbers.map((a) => compact(fold(a))).join(' ')}`
		};
	});
	return { entries, numbers };
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function toTerm(text: string, numbers: Set<string>): Term {
	const device = DEVICE.exec(text);
	if (device) {
		// "td160" soll nicht "td1600" finden, "td16" (kein Gerät) aber weiterhin die 160er
		const [, prefix, digits, suffix] = device;
		const closed = suffix || numbers.has(prefix + digits) ? '(?!\\d)' : '';
		return { text, pattern: new RegExp(`(?<![a-z0-9])${escape(text)}${closed}`), articlePrefix: true };
	}
	if (ONLY_PREFIX.test(text)) {
		return { text, pattern: new RegExp(`(?<![a-z0-9])${text}`), articlePrefix: false };
	}
	const known = numbers.has(text);
	// kurze Zahlen nur am Zahlenanfang, sonst trifft "160" jede zweite Artikelnummer
	const open = /^\d{1,3}(?!\d)/.test(text) ? '(?<!\\d)' : '';
	return {
		text,
		pattern: new RegExp(`${open}(?:${alternatives(text).map(escape).join('|')})${known ? '(?!\\d)' : ''}`),
		articlePrefix: !known && text.length >= 3 && /\d/.test(text)
	};
}

export function parseQuery(query: string, numbers: Set<string>): Term[] {
	// Artikelnummer mit Leerzeichen oder Punkten: "7862 001"
	const digits = query.replace(/\D/g, '');
	if (digits.length >= 6 && /^[\d\s.-]+$/.test(query)) return [toTerm(digits, numbers)];

	const words = canonical(query)
		.replace(/\bart(?:ikel)?[.-]?(?:nr|nummer)?[.:]+/g, ' ')
		.split(/\s+/)
		.map(compact)
		.filter(Boolean);
	const relevant = words.filter((w) => !STOPWORDS.has(w));
	return [...new Set(relevant.length ? relevant : words.filter((w) => w !== 'thorens'))].map((w) =>
		toTerm(w, numbers)
	);
}

/** Kleiner ist besser; null = kein Treffer */
function score(entry: Entry, terms: Term[]): number | null {
	let base = 2000;
	let sum = 0;
	for (const { text, pattern, articlePrefix } of terms) {
		if (entry.articles.includes(text)) {
			base = 0;
			continue;
		}
		if (articlePrefix && entry.articles.some((a) => a.startsWith(text))) {
			base = Math.min(base, 1000);
			continue;
		}
		const at = entry.title.search(pattern);
		if (at >= 0) sum += at === 0 || entry.title[at - 1] === ' ' ? 10 : 12;
		else if (pattern.test(entry.context)) sum += 20;
		else if (pattern.test(entry.rest)) sum += 40;
		else return null;
	}
	return base + sum;
}

export function searchParts(index: SearchIndex, query: string): Part[] {
	const terms = parseQuery(query, index.numbers);
	const hits: { part: Part; rank: number }[] = [];
	for (const entry of index.entries) {
		const rank = score(entry, terms);
		// Ausverkauftes nur bei gleichem Rang nach hinten
		if (rank !== null)
			hits.push({ part: entry.part, rank: rank + (entry.part.availability === 'soldout' ? 0.5 : 0) });
	}
	return hits.sort((a, b) => a.rank - b.rank).map((h) => h.part);
}

export interface ModelGroup<T> {
	series: string;
	models: T[];
}

export function groupBySeries<T extends { series: string }>(models: T[]): ModelGroup<T>[] {
	const groups = new Map<string, T[]>();
	for (const model of models) {
		const group = groups.get(model.series);
		if (group) group.push(model);
		else groups.set(model.series, [model]);
	}
	return [...groups].map(([series, models]) => ({ series, models }));
}

/** Plattenspieler zur Eingabe, beste Treffer zuerst, nach Baureihe gruppiert */
export function matchModels(models: Model[], query: string): ModelGroup<Model>[] {
	const strip = (text: string) => text.replace(/[^a-z0-9]/g, '');
	const raw = strip(fold(query)).replace(/^thorens/, '');
	if (!raw) return groupBySeries(models);
	const canon = strip(canonical(query)).replace(/^thorens/, '');

	const rankKey = (key: string, needle: string): number => {
		if (key === needle || key.replace(/^[a-z]+/, '') === needle) return 0;
		const at = key.indexOf(needle);
		if (at === 0) return 1;
		if (at < 0) return 9;
		// "26" soll nicht "126" finden, "126" aber "td126"
		return /\d/.test(needle[0]) && /\d/.test(key[at - 1]) ? 9 : 2;
	};

	const hits = models
		.map((model) => {
			let rank = strip(fold(model.series)).includes(raw) ? 4 : 9;
			for (const name of [model.name, ...model.aliases]) {
				rank = Math.min(rank, rankKey(strip(canonical(name)), canon), rankKey(strip(fold(name)), raw));
			}
			return { model, rank };
		})
		.filter((h) => h.rank < 9)
		.sort((a, b) => a.rank - b.rank);
	return groupBySeries(hits.map((h) => h.model));
}
