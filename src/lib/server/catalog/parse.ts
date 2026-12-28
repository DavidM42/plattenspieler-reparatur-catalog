import { parse, HTMLElement, NodeType, type Node } from 'node-html-parser';
import type { Availability, Part, Price } from '#lib/types.ts';

/** Seite, wie sie die WordPress-REST-API liefert */
export interface WpPage {
	slug: string;
	link: string;
	title: { rendered: string };
	modified: string;
	content: { rendered: string };
}

/** Teil ohne Modellzuordnung; die ergänzt models.ts */
export type RawPart = Omit<Part, 'modelIds' | 'tonearmModelIds' | 'tonearms'>;

// ---------------------------------------------------------------- HTML -> Blöcke

/** Zeile zwischen zwei <br>; Bereiche sind [start, ende) in text */
interface Line {
	text: string;
	bold: boolean[];
	del: boolean[];
}

interface Block {
	tag: string;
	lines: Line[];
	images: string[];
}

const BLOCK_TAGS = new Set(
	'p h1 h2 h3 h4 h5 h6 li ul ol div figure table tr td blockquote section'.split(' ')
);

function toBlocks(html: string): Block[] {
	const blocks: Block[] = [];
	const newLine = (): Line => ({ text: '', bold: [], del: [] });
	let block: Block = { tag: 'p', lines: [newLine()], images: [] };

	const flush = (tag: string) => {
		const lines = block.lines.map(trimLine).filter((l) => /[\p{L}\p{N}]/u.test(l.text));
		if (lines.length || block.images.length) blocks.push({ ...block, lines });
		block = { tag, lines: [newLine()], images: [] };
	};

	const walk = (node: Node, tag: string, bold: boolean, del: boolean) => {
		if (node.nodeType === NodeType.TEXT_NODE) {
			const line = block.lines[block.lines.length - 1];
			// Whitespace (inkl. &nbsp;) wie im Browser zusammenfassen
			for (const ch of node.text.replace(/[\u200b\u00ad]/g, '').replace(/\s+/g, ' ')) {
				if (ch === ' ' && (line.text === '' || line.text.endsWith(' '))) continue;
				line.text += ch;
				for (let i = 0; i < ch.length; i++) {
					line.bold.push(bold);
					line.del.push(del);
				}
			}
			return;
		}
		if (!(node instanceof HTMLElement)) return;
		const name = (node.rawTagName ?? '').toLowerCase();
		if (name === 'script' || name === 'style') return;
		if (name === 'br') {
			block.lines.push(newLine());
			return;
		}
		if (name === 'img') {
			const src = node.getAttribute('src')?.trim() ?? '';
			if (/^https?:\/\//i.test(src) && !block.images.includes(src)) block.images.push(src);
			return;
		}
		const isBlock = BLOCK_TAGS.has(name);
		if (isBlock) flush(name);
		for (const child of node.childNodes) {
			walk(
				child,
				isBlock ? name : tag,
				bold || name === 'strong' || name === 'b' || /^h\d$/.test(name),
				del || name === 'del' || name === 's'
			);
		}
		if (isBlock) flush(tag);
	};

	walk(parse(html), 'p', false, false);
	flush('p');
	return blocks;
}

function trimLine(line: Line): Line {
	const start = line.text.length - line.text.trimStart().length;
	const end = line.text.trimEnd().length;
	return {
		text: line.text.slice(start, end),
		bold: line.bold.slice(start, end),
		del: line.del.slice(start, end)
	};
}

// ---------------------------------------------------------------- Zeile analysieren

const NUMBER = String.raw`(?<![\d.,×x])(?<euro>\d{1,3}(?:\.\d{3})+|\d+)(?:,(?<cent>\d{2}))?`;
/** "22.- EUR", "17,50 EUR", "15- EUR", "129. -EUR", aber auch "98.-" ohne Währung */
const PRICE = new RegExp(
	String.raw`${NUMBER}(?:\s*[.,]?\s?[-–]?\s*(?:€|EUR(?![a-z])|Euro?\b)|\s?[.,][-–](?![\d\p{L}]))`,
	'gu'
);
const NOT_A_PRICE = /(?:UVP|Einzelpreis)\s*:?\s*$/i;
const SOLD_OUT =
	/\(?\s*(?:ausverkauft|nicht mehr lieferbar|w[iu]rde? ersetzt dur?ch(?= ))\s*\)?/giu;
const LAST =
	/\bletzte[rsn]?\s+\p{Lu}\p{L}+|\bnoch\s+\d+\s*(?:Stück|Satz|Set)\b|\bnur noch wenige\b|\b\d+x\s+(?:auf Lager|lagernd)/iu;

/** eine Nummer, aber keine Mengen oder Maße ("2x", "443x345x65mm") */
const ART_TOKEN = String.raw`(?!\d+[x×]\d|\dx\b)(?:S )?[A-Za-z]{0,5}\d\w*(?:[-._]\w+)*`;
const ART = new RegExp(
	String.raw`Art(?:ikel)?\s?[:.]\s*(?:Art[:.]\s*)?(?<first>(?:${ART_TOKEN})(?![×]))` +
		String.raw`(?<more>(?:\s*(?:\/|\+)\s*(?:Art[:.]\s*)?(?!T[DP]\d)${ART_TOKEN}` +
		String.raw`|\s*,?\s(?:(?:oder|auch|bzw\.?|u\.|o\.|and|und)\s)?(?:Art[:.]\s*)?(?=\w*\d\w*\d\w*\d\w*\d)(?!EMT)[A-Z]?\d\w{4,}(?:[-/]\w+)*(?![\w,.]*[x×]))*)`,
	'g'
);
/** Artikelnummern ohne "Art:" */
const BARE_ART =
	/(?<![\w.,/+-])(?:C\d{7}|S\d{3}-\d{2,4}|\d{7,9}[a-zA-Z]{0,2})(?:-\w+)?(?:\s?\/\s?\d{7})?(?![\w×])/g;

/** davor bleibt die Nummer im Text, sonst wird der Satz unlesbar */
const KEEP_ARTICLE = /(?:\bzu|\bmit(?: der)?|ersetzt(?: dort| auch)?|\bErsatz|\bfür|bestehe.*)\s*$/i;

interface PriceHit extends Price {
	start: number;
	end: number;
}

interface Info {
	line: Line;
	/** nicht mehr auszugebende Zeichen (Preis, Artikelnummer, Hinweise) */
	cut: boolean[];
	/** Position, an der der Titel spätestens endet */
	stop: number;
	prices: PriceHit[];
	articles: string[];
	sold: boolean;
	last: boolean;
	offer: boolean;
}

const parseAmount = (euro: string, cent?: string) =>
	Number(euro.replace(/\./g, '')) + (cent ? Number(cent) / 100 : 0);

function mask(cut: boolean[], start: number, end: number) {
	for (let i = start; i < end; i++) cut[i] = true;
}

/** Text im Bereich ohne ausgeblendete Zeichen, Lücken werden zu Leerzeichen */
function render(info: Info, start = 0, end = info.line.text.length): string {
	let out = '';
	for (let i = start; i < end; i++) {
		if (!info.cut[i]) out += info.line.text[i];
		else if (!out.endsWith(' ')) out += ' ';
	}
	return out;
}

function splitArticles(first: string, more: string): string[] {
	const result = [first.replace(/^S /, 'S')];
	for (const m of more.matchAll(new RegExp(String.raw`(\/)?\s*(?:Art[:.]\s*)?(${ART_TOKEN})`, 'g'))) {
		const prev = result[result.length - 1];
		// "6895072/73" ist eine Kurzschreibweise und bleibt zusammen
		if (m[1] && m[2].length <= 4 && prev.length > m[2].length) result[result.length - 1] = `${prev}/${m[2]}`;
		else result.push(m[2]);
	}
	return result;
}

function analyse(line: Line): Info {
	const { text } = line;
	const info: Info = {
		line,
		cut: new Array(text.length).fill(false),
		stop: text.length,
		prices: [],
		articles: [],
		sold: false,
		last: LAST.test(text),
		offer: false
	};
	const stops: number[] = [];

	// durchgestrichene Bereiche liefern den alten Preis
	const originals: { end: number; amount: number }[] = [];
	for (let i = 0; i < text.length; i++) {
		if (!line.del[i]) continue;
		let end = i;
		while (end < text.length && line.del[end]) end++;
		const m = new RegExp(NUMBER, 'u').exec(text.slice(i, end));
		if (m?.groups) {
			originals.push({ end, amount: parseAmount(m.groups.euro, m.groups.cent) });
			stops.push(i);
		}
		mask(info.cut, i, end);
		i = end;
	}

	for (const m of text.matchAll(PRICE)) {
		if (line.del[m.index]) continue;
		if (NOT_A_PRICE.test(text.slice(0, m.index))) {
			stops.push(text.slice(0, m.index).search(/\(?\s*(?:UVP|Einzelpreis)\s*:?\s*$/i));
			continue;
		}
		if (/kaufen wir/.test(text)) continue;
		const { euro, cent } = m.groups!;
		const hit: PriceHit = {
			amount: parseAmount(euro, cent),
			start: m.index,
			end: m.index + m[0].length
		};
		const from = info.prices.at(-1)?.end ?? 0;
		const old = originals.find((o) => o.end > from && o.end <= hit.start);
		if (old && old.amount > hit.amount) hit.original = old.amount;
		info.prices.push(hit);
		mask(info.cut, hit.start, hit.end);
		stops.push(hit.start);
	}

	for (const m of text.matchAll(ART)) {
		if (info.cut[m.index]) continue;
		// Ziffern, die schon als Preis erkannt sind, gehören nicht zur Nummer
		let end = m.index;
		while (end < m.index + m[0].length && !info.cut[end]) end++;
		const again = new RegExp(ART.source).exec(text.slice(m.index, end));
		if (!again?.groups) continue;
		info.articles.push(...splitArticles(again.groups.first, again.groups.more ?? ''));
		// "ersetzt Art:…" bleibt lesbar in der Beschreibung stehen
		if (!KEEP_ARTICLE.test(text.slice(0, m.index)))
			mask(info.cut, m.index, m.index + again[0].length);
		// "Tonarmboard (Art:…) mit Subchassis": kurzer Titel geht hinter der Nummer weiter
		const goesOn = /^\)?\s*(?:mit|und|für)\s/.test(text.slice(m.index + again[0].length));
		if (!goesOn || m.index > 25) stops.push(m.index);
	}
	const bare = [...text.matchAll(BARE_ART)].filter((m) => !info.cut[m.index] && depthAt(text, m.index) <= 0);
	if (!info.articles.length && bare.length && bare.length < 3 && !/bestehe|\(\d{7}\+/.test(text)) {
		for (const m of bare) {
			info.articles.push(...m[0].split(/\s?\/\s?/));
			if (bare.length > 1 || KEEP_ARTICLE.test(text.slice(0, m.index))) continue;
			mask(info.cut, m.index, m.index + m[0].length);
			stops.push(m.index);
		}
	}

	const soldHits = [...text.matchAll(SOLD_OUT)].filter((m) => !line.del[m.index]);
	for (const m of soldHits) {
		if (!/ersetzt/.test(m[0])) mask(info.cut, m.index, m.index + m[0].length);
		stops.push(m.index);
	}
	// "Ausverkauft. Alternativ ... 17,50 EUR" ist lieferbar
	const lastPrice = info.prices.at(-1);
	info.sold = soldHits.length > 0 && !(lastPrice && soldHits.at(-1)!.index < lastPrice.start);
	info.offer = info.sold || info.prices.length > 0;

	stops.sort((a, b) => a - b);
	info.stop =
		stops.find((s) => (render(info, 0, s).match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 4) ?? text.length;
	return info;
}

const isDeleted = (line: Line) =>
	line.del.filter((d, i) => d && line.text[i] !== ' ').length >
	0.8 * line.text.replace(/ /g, '').length;

// ---------------------------------------------------------------- Texte säubern

function tidy(text: string): string {
	let s = text.replace(/®/g, '').replace(/\((?:lagernd)?[\s,.;:+/-]*\)/g, ' ');
	s = s
		// Tippfehler der Quelle: "LagerplatteTD126"; "Art:" ohne Nummer
		.replace(/(\p{Ll})(?=T[DP]\d)/gu, '$1 ')
		.replace(/\bArt:\s*(?=\d+[x×]|$)/g, '')
		.replace(/\s+/g, ' ')
		.replace(/\(\s+/g, '(')
		.replace(/\s+([,;.)!])/g, '$1')
		.replace(/([,;])(?:\s*[,;.])+/g, '$1')
		.replace(/\(\s*[,;]\s*/g, '(')
		.replace(/(?<!\.)\.\s*\.(?!\.)/g, '.')
		.trim();
	return s.replace(/^[\s,;:.)+/|–-]+(?!\d)/, '').replace(/(?<!\d\.)[\s,;:(+/|–-]+$/, '').trim();
}

const tidyTitle = (text: string) => {
	const s = tidy(text).replace(/^"(.*)"$/, '$1').replace(/(?<!\b(?:u\.a|usw|inkl))\.+$/i, '').trim();
	// einzelne offene Klammer am Ende schließen
	return (s.match(/\(/g)?.length ?? 0) > (s.match(/\)/g)?.length ?? 0) ? `${s})` : s;
};

const ONLY_FILLER = /^(?:(?:für|von|mit|der|zu|je|bei|im|Set|Stück|NOS bei)\s*)$/;

const joinText = (parts: string[]) => {
	const seen: string[] = [];
	for (const part of parts.map(tidy)) {
		if (/[\p{L}\p{N}]/u.test(part) && !ONLY_FILLER.test(part) && !seen.includes(part)) seen.push(part);
	}
	return seen.map((p, i) => (i < seen.length - 1 && !/[.!?:]$/.test(p) ? `${p}.` : p)).join(' ');
};

const MODEL = /\bT[A-Z]{1,2}O?\s?\d{2,4}\w*/;
const MODEL_RUN =
	/\bT[DP]O?\s?\d[\w-]*(?:(?:\s*[/+,&]\s*|\s+(?:und\s+|sowie\s+|oder\s+)?)(?:T[DP]O?\s?\d[\w-]*|\d{2,4}[a-zA-Z]{0,4}(?:-\d)?\b|MK\s?[IVX\d]+(?:[+-][IVX]+)*|[IVX]{1,3}\b|ES\b|SF\b|SQ\b|L\b|Spezial\b|Super\b|Exclusiv\b|Jubilee\b|Ambiance\b|Concrete\b|Phantasie\b|Prestige\b|Reference\b|Centennial\b))*/g;
const ABBREVIATION = /(?:inkl|incl|z\.B|u\.A|u\.a|ca|bzw|max|mech|el|evtl|No|kompl|Art|usw|aD|d)\.$/i;
const TITLE_MAX = 80;

const FILLER = 'für|von|mit|und|oder|der|die|den|das|des|dem|bei|z\\.B\\.?|auf|aus|zum|zu|im|kompatibel|ersetzt';

/** keine hängenden Präpositionen am Titelende ("... für Thorens") */
function withoutDangling(text: string, end: number): number {
	const dangling = new RegExp(String.raw`(?:^|\s)(?:${FILLER})\s*(?:Thorens®?)?\s*$`);
	for (let m = dangling.exec(text.slice(0, end)); m && m.index > 8; m = dangling.exec(text.slice(0, end))) end = m.index;
	return end;
}

const depthAt = (text: string, pos: number) =>
	(text.slice(0, pos).match(/\(/g)?.length ?? 0) - (text.slice(0, pos).match(/\)/g)?.length ?? 0);

/** Ende des Titels innerhalb der Zeile; schneidet nie mitten in Modell-Listen */
function titleEnd(info: Info): number {
	const { text, bold } = info.line;
	const len = (end: number) => tidyTitle(render(info, 0, end)).length;
	const guard = (pos: number) => {
		for (const run of text.matchAll(MODEL_RUN)) {
			const end = run.index + run[0].length;
			if (pos <= run.index || pos >= end) continue;
			if (len(end) <= TITLE_MAX + 30 || len(run.index) < 15) return end;
			return run.index;
		}
		return pos;
	};

	let stop = info.stop;
	if (len(stop) > 70) for (const m of text.slice(0, stop).matchAll(/[.!?](?=\s+["'„(]?\p{Lu})|:$|:(?=\s+\p{L})/gu)) {
		const end = m.index + 1;
		if (len(end) >= 15 && depthAt(text, end) <= 0 && !ABBREVIATION.test(text.slice(0, end))) {
			stop = end;
			break;
		}
	}
	stop = guard(stop);
	if (len(stop) <= TITLE_MAX) return withoutDangling(text, stop);

	const strong: number[] = [];
	const weak: number[] = [];
	const spaces: number[] = [];
	const inner: number[] = [];
	for (let i = 1; i < stop; i++) {
		const l = len(i);
		if (l < 18) continue;
		if (l > TITLE_MAX) break;
		if (guard(i) !== i) continue;
		const depth = depthAt(text, i);
		const boundary = /[\s,.)]/.test(text[i - 1]) || text[i] === ' ';
		if (depth <= 0 && ((bold[i - 1] && !bold[i] && boundary) || text[i] === '(' || /^ (?:[–-]|sofern|welche[rsn]?|aber) /.test(text.slice(i, i + 9)))) strong.push(i);
		else if (depth <= 0 && text[i] === ',' && text[i + 1] === ' ') weak.push(i);
		else if (text[i] === ' ' && !/^\s\d/.test(text.slice(i))) (depth <= 0 ? spaces : inner).push(i);
	}
	return withoutDangling(text, strong.at(-1) ?? weak.at(-1) ?? spaces.at(-1) ?? inner.at(-1) ?? guard(stop));
}

/** Preis-Zusätze ("3er Set", "pauschal", "+ Porto") als Label abtrennen */
function labelPrices(info: Info) {
	const { text } = info.line;
	info.prices.forEach((price, k) => {
		const from = k === 0 ? 0 : info.prices[k - 1].end;
		const labels: string[] = [];

		const after = /^\s*(?:\/\s?Stück|pauschal|\+ Porto|SONDERPREIS!*)/i.exec(text.slice(price.end));
		if (after) {
			mask(info.cut, price.end, price.end + after[0].length);
			if (/Stück/.test(after[0])) labels.push('pro Stück');
			else if (/Porto/.test(after[0])) labels.push('zzgl. Porto');
			else if (/pauschal/i.test(after[0])) labels.push('pauschal');
		}

		const takeTail = (re: RegExp) => {
			// Position über ausgeblendete Zeichen hinweg suchen
			let visible = '';
			const pos: number[] = [];
			for (let i = from; i < price.start; i++) {
				if (info.cut[i]) continue;
				visible += text[i];
				pos.push(i);
			}
			const m = re.exec(visible);
			if (!m || !m[0].trim()) return '';
			for (let i = m.index; i < m.index + m[0].length; i++) info.cut[pos[i]] = true;
			return m[0].trim();
		};

		const service = /Für den Service,\s*(.+?),?\s*nehmen wir\s*$/.exec(text.slice(from, price.start));
		if (service) {
			labels.push(`Service ${service[1]}`);
		} else if (k > 0) {
			const between = tidy(render(info, from, price.start)).replace(/^\(/, '');
			if (between && between.length <= 70) {
				mask(info.cut, from, price.start);
				if (text[price.end] === ')') info.cut[price.end] = true;
				const prefix = info.prices[k - 1].label?.startsWith('Service') ? 'Service ' : '';
				labels.unshift(prefix + between);
			}
		} else {
			takeTail(/\b(?:Sonderpreis|Sonderpr\.|Angebot|Preis|für nur|für)\s*:?\s*$/i);
			if (/^je$/.test(takeTail(/(?<=\s)je\s*$/))) labels.unshift('je');
			const unit = takeTail(
				/(?<![\p{L}\d])(?:(?:kompletter|pro|im)\s+)?(?:\d+\s?er[- ]?(?:Set|Satz)|Set(?:\s+(?:mit\s+)?\(?\d+ Stück\)?)?|\d+\s?Stück|Stückpreis|Satz|Paar|Stück)\s*:?\s*$/iu
			);
			if (unit) labels.unshift(tidy(unit));
			else if (info.prices.length > 1) {
				const option = takeTail(/(?<=[\s,])(?:mit|ohne)\s+\p{L}+\s*$/u);
				if (option) labels.unshift(option);
			}
		}
		if (labels.length) price.label = labels.join(', ');
	});
}

// ---------------------------------------------------------------- Zeilen -> Teile

interface Draft {
	title: string;
	texts: string[];
	/** gesamter Zeilentext, falls der Titel aus einer Zwischenüberschrift kommt */
	full?: string;
	articles: string[];
	prices: Price[];
	/** ein Eintrag je Angebotszeile */
	states: Availability[];
	images: string[];
	anchor: string;
	/** Text vor dem Anker, falls dieser mehrfach vorkommt */
	anchorBlock: number;
	/** Einzelpreis gilt für mehrere darunter gelistete Ausführungen */
	perItem: boolean;
}

/** Zeilen, die nur eine Variante des vorigen Teils beschreiben */
const CONTINUATION =
	/^[–-]?\s*(?:\(|bei \d|ab \d|je\b|im Set\b|\d+er[- ]?(?:Set|Satz)\b|Set\b|Stück\b|Satz\b|Paar\b|mit\b|ohne\b|wie oben|optional|Angebot\b|B-Ware)/i;
const VARIANT_WORD =
	/^(?:Drahtstärke|Rohrlänge|Länge|Achslänge|Ausführung|Durchmesser|Version|Gewicht|Größe|Farbe|Stück|Satz|Rep\b)/i;
const GENERIC_HEADING = /^(?:Ersatzteile|Erstatzteile|Befestigungsteile|Diverse Teile)\b/i;
const SERVICE = /^(?:Dienstleistung|Reparatur)\b/i;

const firstTwo = (text: string) => text.split(' ').slice(0, 2).join(' ');

/** erstes aussagekräftiges Wort, klein geschrieben */
function leadWord(text: string): string {
	const word = text
		.replace(/®/g, '')
		.split(/[\s,()]+/)
		.find((w) => /[\p{L}\d]{2}/u.test(w) && !/^(?:thorens|originale?|–|T[A-Z]{1,2}O?\d.*)$/i.test(w));
	return word && word.length >= 5 && !VARIANT_WORD.test(word) ? word.toLowerCase() : '';
}

const sharesWord = (word: string, text: string) =>
	word !== '' &&
	text
		.toLowerCase()
		.split(/[\s,()/]+/)
		.some((w) => w.length >= 5 && (w.startsWith(word) || word.startsWith(w)));

const state = (info: Info): Availability =>
	info.sold ? 'soldout' : info.last ? 'last' : info.prices.length ? 'available' : 'unknown';

/** "Plattenteller für verschiedene Thorens Plattenspieler" -> "Plattenteller" */
const shortHeading = (text: string) =>
	text.replace(/\s+für (?:verschiedene |diverse )?Thorens Plattenspieler(?: mit verschiedenen \p{L}+)?/u, '');

const plainPrice = ({ amount, original, label }: Price): Price => ({
	amount,
	...(original !== undefined && { original }),
	...(label && { label })
});

function newDraft(info: Info, title: string, texts: string[], blockIndex: number): Draft {
	return {
		title,
		texts,
		articles: [...info.articles],
		prices: info.prices.map(plainPrice),
		states: info.offer ? [state(info)] : [],
		images: [],
		anchor: info.line.text,
		anchorBlock: blockIndex,
		perItem: info.prices[0]?.label === 'je'
	};
}

/** eigenständige Zeile: Titel vorn, Rest in die Beschreibung */
function draftFromLine(info: Info, blockIndex: number): Draft {
	labelPrices(info);
	// Werbesätze am Anfang gehören in die Beschreibung, nicht in den Titel
	const intro = /^(?:Suchen Sie|Alle )[^:!]+[:!]\s+/.exec(info.line.text)?.[0] ?? '';
	const lead = render(info, 0, intro.length);
	mask(info.cut, 0, intro.length);
	const end = titleEnd(info);
	const title = tidyTitle(render(info, 0, end)).replace(/^Wir haben (?:noch )?eine[nr]? neuen? (?:präzisen )?/, '');
	return { ...newDraft(info, title, [render(info, end), lead], blockIndex), full: render(info) };
}

/** Zeile als weitere Variante (Preis + Label) an ein Teil hängen */
function addVariant(draft: Draft, info: Info) {
	const full = tidy(tidy(render(info)).replace(/^\(([^()]*)\)?$/, '$1'));
	let label = full.replace(/\s*\b(?:Angebot|Sonderpreis|je|Stück je|für)\s*:?$/i, (m) => (/Stück/.test(m) ? ' Stück' : ''));
	if (label.length > 70) {
		const cut = label.slice(0, 70);
		label = tidy(cut.slice(0, Math.max(cut.lastIndexOf('('), cut.lastIndexOf(','), cut.lastIndexOf(' '))));
		draft.texts.push(full);
	}
	info.prices.forEach((price, k) => {
		if (k > 0) labelPrices(info);
		const own = k === 0 ? label : (price.label ?? label);
		draft.prices.push(plainPrice({ ...price, label: info.sold ? tidy(`${own} – ausverkauft`) : own }));
	});
	if (!info.prices.length) draft.texts.push(info.sold ? `${full}: ausverkauft` : full);
	draft.articles.push(...info.articles);
	draft.states.push(state(info));
}

function addNote(draft: Draft, info: Info) {
	draft.texts.push(render(info));
	draft.articles.push(...info.articles);
	if (info.last && !info.offer) draft.states = draft.states.map((s) => (s === 'available' ? 'last' : s));
}

/** Block ohne Überschriftzeile: erste Zeile ist bereits ein Angebot */
function splitPlain(infos: Info[], blockIndex: number): Draft[] {
	const drafts: Draft[] = [draftFromLine(infos[0], blockIndex)];
	const leads = [leadWord(infos[0].line.text)];
	const lastOffer = infos.findLastIndex((i) => i.offer);

	infos.slice(1).forEach((info, i) => {
		const { text } = info.line;
		const current = drafts[drafts.length - 1];
		if (!info.offer) {
			// Text nach dem letzten Angebot gilt für alle Teile des Absatzes
			const shared = i + 1 > lastOffer && !current.perItem;
			for (const d of shared ? drafts : [current]) addNote(d, info);
			return;
		}
		if (/^Der Preis .*beträgt/.test(text)) {
			current.prices.unshift(...info.prices.map(plainPrice));
			current.articles.push(...info.articles);
			return;
		}
		const lead = leadWord(text);
		const isLead = lead !== '' && leads.some((l) => l !== '' && (l.startsWith(lead) || lead.startsWith(l)));
		const repeated = drafts.some((d) => firstTwo(d.anchor) === firstTwo(text));
		const listed = current.perItem && !info.prices.length;
		const starts =
			SERVICE.test(text) ||
			(!listed &&
				!CONTINUATION.test(text) &&
				!VARIANT_WORD.test(text) &&
				(/^original\b/.test(text) || !/^[–-]?\s*[\p{Ll}\d]/u.test(text)) &&
				(isLead || repeated || MODEL.test(text) || info.articles.length > 0 || /^\p{Lu}\p{Ll}{7,}/u.test(text)));
		if (starts) {
			drafts.push(draftFromLine(info, blockIndex));
			leads.push(lead);
		} else addVariant(current, info);
	});
	return drafts;
}

/** Block mit Überschriftzeile(n), darunter Varianten oder eigenständige Teile */
function splitHeaded(infos: Info[], first: number, blockIndex: number): Draft[] {
	const head = infos[0];
	const headText = head.line.text;
	const offers = infos.filter((i) => i.offer);
	const leads = offers.map((i) => leadWord(i.line.text));
	const generic = GENERIC_HEADING.test(headText);
	const trivial = headText.length <= 12 || !/\p{L}{4}/u.test(headText.replace(/\bT[DP]\d\w*|\b\d*MK[IVX]*\b/g, ''));

	const standsAlone = (info: Info) => {
		const lead = leadWord(info.line.text);
		if (CONTINUATION.test(info.line.text) || /^(?:\p{Ll}|\d+(?:,\d+)?[″"])/u.test(info.line.text)) return false;
		return trivial || firstTwo(info.line.text) === firstTwo(headText) || sharesWord(lead, headText.split(' ').slice(0, 3).join(' ')) || (lead !== '' && leads.filter((l) => l === lead).length > 1);
	};
	const separate =
		generic ||
		(offers.length > 1
			? offers.some((i) => !CONTINUATION.test(i.line.text) && (standsAlone(i) || MODEL.test(i.line.text)))
			: // "Tellermatten aus Leder" / "Tellermatte Wildleder"
				sharesWord(leads[0], headText) && !headText.toLowerCase().split(/[\s,]+/).includes(leads[0]));

	const headEnd = titleEnd(head);
	const headTitle = tidyTitle(render(head, 0, headEnd));
	const details = [render(head, headEnd), ...infos.slice(1, first).map((i) => render(i))];

	if (!separate) {
		const draft = newDraft(head, headTitle, details, blockIndex);
		for (const i of infos.slice(1, first)) draft.articles.push(...i.articles);
		for (const info of infos.slice(first)) {
			if (!info.offer) addNote(draft, info);
			else if (offers.length > 1) addVariant(draft, info);
			else {
				// nur ein Angebot: Zeile ist Beschreibung, nicht Variante
				labelPrices(info);
				draft.prices.push(...info.prices.map(plainPrice));
				draft.states.push(state(info));
				addNote(draft, info);
			}
		}
		if (head.last || infos.slice(1, first).some((i) => i.last)) draft.states = draft.states.map((s) => (s === 'available' ? 'last' : s));
		return [draft];
	}

	const drafts: Draft[] = [];
	const lastOffer = infos.findLastIndex((i) => i.offer);
	infos.slice(first).forEach((info, k) => {
		const current = drafts[drafts.length - 1];
		if (!info.offer) {
			for (const d of first + k > lastOffer ? drafts : [current]) addNote(d, info);
			return;
		}
		if (current && CONTINUATION.test(info.line.text)) return addVariant(current, info);
		const draft = draftFromLine(info, blockIndex);
		if (generic) {
			const context = headTitle.replace(/^\S+\s+(?:Teile\s+)?(?:für\s+)?/, '');
			draft.title = `${draft.title} (${context})`;
			draft.texts.push(...details);
		} else if (SERVICE.test(info.line.text) || standsAlone(info)) {
			draft.texts.push(...(trivial ? details : [render(head), ...details.slice(1)]));
		} else {
			draft.title = `${shortHeading(headTitle)} – ${draft.title}`;
			draft.texts.push(...details);
		}
		if (!draft.articles.length) draft.articles.push(...head.articles);
		drafts.push(draft);
	});
	return drafts;
}

// ---------------------------------------------------------------- Textfragment

const flat = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

const encodeFragment = (s: string) => encodeURIComponent(s).replace(/-/g, '%2D').replace(/'/g, '%27');

function countHits(haystack: string, needle: string): number {
	let count = 0;
	for (let i = haystack.indexOf(needle); i >= 0; i = haystack.indexOf(needle, i + 1)) {
		const before = haystack[i - 1] ?? ' ';
		const after = haystack[i + needle.length] ?? ' ';
		if (!/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after)) count++;
	}
	return count;
}

/** Seitentext mit den Leerzeichen, die der Browser sieht: &nbsp; bleibt und wird nicht zusammengefasst */
function renderedText(html: string): string {
	const broken = html.replace(/<(?:br|\/?(?:p|h[1-6]|li|ul|ol|div|figure|table|tr|td|blockquote|section))\b[^>]*>/gi, '\n');
	return parse(broken).textContent.replace(/[ \t\r\n]+/g, ' ');
}

/** Textfragmente vergleicht der Browser zeichengenau, "\u00a0 " ist dort nicht dasselbe wie " " */
function asRendered(text: string, rendered: string): string {
	const pattern = text
		.split(' ')
		.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
		.join('\\s+');
	return rendered.match(new RegExp(pattern))?.[0] ?? text;
}

/** kürzester eindeutiger Zeilenanfang; sonst mit vorangehendem Text als Kontext */
function fragment(
	anchor: string,
	blockIndex: number,
	blocks: Block[],
	page: string,
	rendered: string
): string {
	const encode = (text: string) => encodeFragment(asRendered(text, rendered));
	const words = anchor.replace(/^[–-]\s*/, '').split(' ');
	for (let n = Math.min(3, words.length); n <= words.length; n++) {
		const text = words.slice(0, n).join(' ');
		if (countHits(page, flat(text)) === 1) return encode(text);
	}
	const full = words.join(' ');
	for (let b = blockIndex; b >= 0; b--) {
		const lines = blocks[b].lines.map((l) => l.text);
		const at = b === blockIndex ? lines.indexOf(anchor) : lines.length;
		if (at <= 0) continue;
		const prefix = lines[at - 1].split(' ').slice(-6).join(' ');
		return `${encode(prefix)}-,${encode(full)}`;
	}
	return encode(full);
}

// ---------------------------------------------------------------- Seite

function slugify(text: string): string {
	return text
		.toLowerCase()
		.replace(/ä/g, 'ae')
		.replace(/ö/g, 'oe')
		.replace(/ü/g, 'ue')
		.replace(/ß/g, 'ss')
		.normalize('NFKD')
		.replace(/[^a-z0-9]+/g, '-')
		.slice(0, 80)
		.replace(/^-+|-+$/g, '');
}

function availability(draft: Draft): Availability {
	for (const s of ['available', 'last', 'soldout'] as const) if (draft.states.includes(s)) return s;
	return 'unknown';
}

/** Absätze, die trotz Preis kein Angebot sind */
const INFO_BLOCK = /Versandkosten|kaufen wir|KEINE Bastlerplatinen/;
/** Absätze, die eine weitere Variante des vorigen Teils sind */
const CONTINUED_BLOCK = /^(?:B-Ware|Sollte zusätzlich|Sonderdurchmesser)/;
/** Hinweise, die zum vorigen Teil gehören */
const NOTE_BLOCK = /^(?:Anmerkung|Service Info)/;

/** Absatz ohne Preise + Folgeabsatz mit "– Variante ..." gehören zusammen */
function joinIntros(blocks: Block[]): Block[] {
	const joined: Block[] = [];
	for (const block of blocks) {
		const intro = joined[joined.length - 1];
		if (
			intro?.tag === 'p' &&
			block.tag === 'p' &&
			intro.lines.length &&
			/^[–-] /.test(block.lines[0]?.text ?? '') &&
			block.lines.some((l) => analyse(l).offer) &&
			!intro.lines.some((l) => isDeleted(l) || analyse(l).offer) &&
			!INFO_BLOCK.test(intro.lines[0].text)
		) {
			intro.lines.push(...block.lines);
			intro.images.push(...block.images);
		} else joined.push(block);
	}
	return joined;
}

export function parsePage(page: WpPage): RawPart[] {
	const blocks = joinIntros(toBlocks(page.content.rendered));
	const rendered = renderedText(page.content.rendered);
	const pageText = flat(blocks.flatMap((b) => b.lines.map((l) => l.text)).join(' '));
	const all: Draft[] = [];
	/** Teile des letzten Absatzes, für nachgestellte Bilder und Hinweise */
	let recent: Draft[] = [];
	/** Überschrift, die für Folgeabsätze nur mit Modellnamen gilt */
	let groupHeading = '';
	/** Zwischenüberschrift (h3/h4) */
	let section = '';
	let listHeading: { text: string; images: string[] } | undefined;

	blocks.forEach((block, index) => {
		const infos = block.lines.filter((l) => !isDeleted(l)).map(analyse);
		if (!infos.length) {
			for (const d of recent) d.images.push(...block.images);
			return;
		}
		const text = infos.map((i) => i.line.text).join(' ');

		if (/^h\d$/.test(block.tag)) {
			section = /^h[3-6]$/.test(block.tag) && /\p{Lu}{2,}[- ]?\d{2,}/u.test(text) ? tidyTitle(text) : '';
			recent = [];
			groupHeading = '';
			return;
		}

		const first = infos.findIndex((i) => i.offer);
		const isInfo = INFO_BLOCK.test(text) || (first < 0 && !infos.some((i) => i.articles.length));

		// "(AUSVERKAUFT)" allein im Folgeabsatz
		if (first >= 0 && !tidy(infos.map((i) => render(i)).join(' ')) && !infos.some((i) => i.prices.length)) {
			for (const d of recent) {
				d.states = ['soldout'];
				d.images.push(...block.images);
			}
			return;
		}
		if (recent.length && CONTINUED_BLOCK.test(text)) {
			const target = recent[recent.length - 1];
			infos.forEach((i) => (i.offer ? addVariant(target, i) : addNote(target, i)));
			target.images.push(...block.images);
			return;
		}
		// Aufzählung ohne Preise ("– Lageröl HM ...") oder Hinweis zum vorigen Teil
		if (recent.length && first < 0 && (NOTE_BLOCK.test(text) || infos.some((i) => /^[–-] /.test(i.line.text)))) {
			for (const d of recent) {
				infos.forEach((i) => addNote(d, i));
				d.images.push(...block.images);
			}
			return;
		}
		if (isInfo) {
			if (block.tag === 'li') return;
			recent = [];
			const isHeading = infos.length === 1 && text.length <= 60 && !/[.!?:]$/.test(text);
			groupHeading = isHeading && block.lines[0].bold.every(Boolean) ? tidyTitle(text) : '';
			listHeading = /nach Liste|:$/.test(text) ? { text: tidyTitle(text), images: block.images } : undefined;
			return;
		}

		const headed = first > 0 && !infos[0].offer;
		const drafts =
			first < 0
				? [infos.slice(1).reduce((d, i) => (addNote(d, i), d), draftFromLine(infos[0], index))]
				: headed
					? splitHeaded(infos, first, index)
					: splitPlain(infos, index);

		if (headed) {
			groupHeading = tidyTitle(render(infos[0], 0, titleEnd(infos[0])));
			section = drafts.length > 1 || GENERIC_HEADING.test(groupHeading) ? '' : section;
		} else if (groupHeading && /^T[A-Z]{1,2}\s?\d/.test(text)) {
			for (const d of drafts) d.title = `${shortHeading(groupHeading)} – ${d.title}`;
		} else groupHeading = '';

		for (const draft of drafts) {
			if (section && /^(?:Das|Die|Der)\s/.test(draft.title)) {
				draft.texts[0] = draft.full ?? draft.title;
				draft.title = section;
			} else if (section) draft.texts.push(section);
			if (block.tag === 'li' && listHeading) {
				draft.texts.push(listHeading.text);
				draft.images.push(...listHeading.images);
			}
			draft.images.unshift(...block.images);
		}
		if (section && drafts.some((d) => d.title === section)) section = '';
		all.push(...drafts);
		recent = drafts;
	});

	const used = new Set<string>();
	return all
		.filter((d) => d.title)
		.map((draft): RawPart => {
			const base = `${page.slug}-${slugify(draft.title) || 'teil'}`;
			let id = base;
			for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
			used.add(id);

			// Modelle aus Preis-Labels müssen auffindbar bleiben
			const known = [draft.title, ...draft.texts].join(' ');
			const labels = draft.prices
				.map((p) => p.label ?? '')
				.filter((l) => (l.match(new RegExp(MODEL, 'g')) ?? []).some((m) => !known.includes(m)));
			// Servicepreise sind nie der Hauptpreis
			const isService = (p: Price) => p.label?.startsWith('Service') ?? false;
			const prices = [...draft.prices.filter((p) => !isService(p)), ...draft.prices.filter(isService)];

			return {
				id,
				title: draft.title,
				description: joinText([...draft.texts, ...labels]),
				articleNumbers: [...new Set(draft.articles)],
				prices,
				availability: availability(draft),
				images: [...new Set(draft.images)],
				categoryId: page.slug,
				sourceUrl: `${page.link}#:~:text=${fragment(draft.anchor, draft.anchorBlock, blocks, pageText, rendered)}`
			};
		});
}

// ---------------------------------------------------------------- Navigation und Kategorien

/** Slugs aller Unterseiten im Menü unter "Thorens Ersatzteile" */
export function parseSubpages(rootHtml: string): string[] {
	const root = parse(rootHtml);
	for (const item of root.querySelectorAll('li')) {
		const link = item.childNodes.find((n): n is HTMLElement => n instanceof HTMLElement && n.rawTagName === 'a');
		if (!link || !/^Thorens®?\s+Ersatzteile$/i.test(link.text.replace(/\s+/g, ' ').trim())) continue;
		const slugs = item.querySelectorAll('ul a').flatMap((a) => {
			const href = a.getAttribute('href');
			if (!href) return [];
			const slug = new URL(href, 'https://plattenspieler-reparatur.de').pathname.split('/').filter(Boolean).pop();
			return slug ? [slug] : [];
		});
		if (slugs.length) return [...new Set(slugs)];
	}
	throw new Error('Keine Unterseiten im Menü "Thorens Ersatzteile" gefunden. Hat sich die Navigation der Quellseite geändert?');
}

/** "Thorens® Antrieb" -> "Antrieb" */
export function cleanCategoryName(title: string): string {
	const text = parse(title).text.replace(/®/g, '').replace(/\s+/g, ' ').trim();
	const name = text.replace(/^Thorens\s+/i, '');
	return name.charAt(0).toUpperCase() + name.slice(1);
}
