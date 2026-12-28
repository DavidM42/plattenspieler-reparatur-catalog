import type { Model } from '#lib/types.ts';

/*
 * Erkennung der Plattenspieler-Modelle im Freitext der Ersatzteilseiten.
 *
 * Zuordnungsregeln (Basis = "TD 126 (alle Versionen)", Variante = "TD 126 MKIII"):
 *  1. "TD126" ohne Version      -> Basis + alle Varianten.
 *  2. "TD126 MKIII"             -> Basis + genau diese Variante. Die Basis sammelt immer alles.
 *  3. "280, 280MKII, 290"       -> steht die nackte Nummer in derselben Aufzählung neben ihren
 *                                  eigenen Varianten, meint sie nur die Urversion (hier MKI).
 *  4. Eigenständige Neuauflagen -> "TD160" ergibt nicht "TD160HD" (`standalone`); der TD 124 DD
 *                                  ist aus demselben Grund ein eigenes Modell.
 *  5. "nicht für TD190-2"       -> schließt aus, auch wenn "TD190" an anderer Stelle passt.
 */

// ---------------------------------------------------------------- Registry

interface VariantDef {
	/** Schlüssel innerhalb der Nummer und zugleich Suffix der ID */
	key: string;
	label: string;
	/** passt nicht automatisch, wenn nur die Basis genannt ist */
	standalone?: boolean;
	aliases?: string[];
}

interface BaseDef {
	id: string;
	name: string;
	series: string;
	variants: VariantDef[];
	aliases: string[];
}

const SERIES = {
	classic: 'TD 101–135, 184, 224 (Klassiker)',
	s104: 'TD 104–115',
	s125: 'TD 125/126/127/226',
	s140: 'TD 140er/150er/160er',
	s170: 'TD 170–240 und 101 A–158',
	s280: 'TD 280/290er',
	s300: 'TD 300er',
	s500: 'TD 500er',
	s700: 'TD 700/800/900er',
	s1500: 'TD 1500/1600 und DD',
	s2000: 'TD 2000/3000er',
	special: 'Sondermodelle',
	emt: 'EMT'
} as const;

const LABELS: Record<string, string> = {
	super: 'Super',
	spezial: 'Spezial',
	exclusiv: 'Exclusiv',
	centennial: 'Centennial',
	jubilee: 'Jubilee',
	ur: 'Ur-Version',
	's-mkiv': 'S MKIV',
	's-mkv': 'S MKV',
	'140th-anniversary': '140th Anniversary'
};

const EXTRA_ALIASES: Record<string, string[]> = {
	'160:b': ['TD160BC'],
	'160:s-mkiv': ['TD160 MKIV'],
	'160:s-mkv': ['TD160 MKV'],
	'280:exclusiv': ['TD280 Exclusive'],
	'147:jubilee': ['Jubilee'],
	'126:centennial': ['Centennial'],
	'124dd:140th-anniversary': ['140th Anniversary']
};

const registry: BaseDef[] = [];
/** Nummer/Schlüssel -> Basis, z. B. "126", "103a", "124dd" */
const byKey = new Map<string, BaseDef>();

function td(series: string, spec: string) {
	// Format: "126:mki,mkii !hd" – "!" markiert eigenständige Neuauflagen
	for (const entry of spec.trim().split(/\s+/)) {
		const [key, list = ''] = entry.split(':');
		const [, num, letters] = /^(\d+)([a-z]*)$/.exec(key)!;
		const id = `td-${num}${letters === 'dd' ? '-dd' : letters}`;
		const suffix = letters ? ` ${letters.toUpperCase()}` : '';
		const compact = `TD${num}${letters.toUpperCase()}`;
		const base: BaseDef = {
			id,
			name: `TD ${num}${suffix}`,
			series,
			variants: list
				.split(',')
				.filter(Boolean)
				.map((raw) => {
					const standalone = raw.startsWith('!');
					const variant = standalone ? raw.slice(1) : raw;
					return {
						key: variant,
						label: LABELS[variant] ?? variant.toUpperCase(),
						standalone,
						aliases: EXTRA_ALIASES[`${key}:${variant}`]
					};
				}),
			aliases: [...new Set([compact, `TD-${compact.slice(2)}`, `TD${num}${suffix}`])]
		};
		registry.push(base);
		byKey.set(key, base);
	}
}

function named(series: string, id: string, name: string, aliases: string[] = []) {
	const base: BaseDef = { id, name, series, variants: [], aliases };
	registry.push(base);
	byKey.set(id, base);
}

td(SERIES.classic, '101 111 121 124:mki,mkii,lb 134 135 184 224');
td(SERIES.s104, '104:mki,mkii 105:mki,mkii 110:mki,mkii 115:mki,mkii,s');
td(
	SERIES.s125,
	'125:mki,mkii,lb 126:mki,mkii,mkiii,mkiv,centennial,spezial 127 226'
);
td(
	SERIES.s140,
	`145:mki,mkii 146:mki,mkii,mkiv,mkv,mkvi 147:jubilee 150:mki,mkii
	160:mki,mkii,super,b,e,s,s-mkiv,s-mkv,atr,!hd 165:mki,spezial
	166:mki,mkii,mkv,mkvi,spezial,bc`
);
td(
	SERIES.s170,
	'101a 102a 103a 148a 158 170:ur,1,2 180 185 190:ur,1,2 201 202 203 206 209 235 240:1,2'
);
td(SERIES.s280, '280:mki,mkii,mkiii,mkiv,exclusiv 290:mki,mkii 295:mki,mkii,mkiii,mkiv');
td(
	SERIES.s300,
	'309:s 316:mki,mkii,mkiii 318:mki,mkii,mkiii 320:mki,mkii,mkiii 321:mki,mkii,s 325 350'
);
td(SERIES.s500, '520:s 521:s 524 525 535 550');
td(SERIES.s700, '700 738 800 810 850 903 905 907');
td(SERIES.s1500, '124dd:140th-anniversary 402dd 403dd 404dd 1500 1600:mkii 1601');
td(SERIES.s2000, '2001:bc 2010 2015 2030 2035 3001');
named(SERIES.special, 'ambiance', 'Ambiance', ['Ambience']);
named(SERIES.special, 'concrete', 'Concrete');
named(SERIES.special, 'mini', 'Mini', ['Thorens Mini']);
named(SERIES.special, 'music-on-vinyl', 'Music on Vinyl');
named(SERIES.special, 'phantasie', 'Phantasie');
for (const n of [1, 2, 3])
	named(SERIES.special, `phonosophie-p${n}`, `Phonosophie P${n}`, [
		`Phonosophie ${n}`,
		`Phonosophie No. ${n}`
	]);
named(SERIES.special, 'prestige', 'Prestige');
named(SERIES.special, 'reference', 'Reference');
named(SERIES.special, 'reference-ii', 'Reference II / Double Drive (Rolf Kelch)', [
	'Reference II',
	'Reference Double Drive'
]);
named(SERIES.special, 'new-reference', 'New Reference');
for (const n of [928, 930, 938, 948, 950])
	named(SERIES.emt, `emt-${n}`, `EMT ${n}`, [`EMT${n}`, `EMT-${n}`]);

const variantId = (base: BaseDef, key: string) => `${base.id}-${key}`;
const hasVariant = (base: BaseDef, key: string) => base.variants.some((v) => v.key === key);

/** alle IDs in Anzeigereihenfolge: Serie, Nummer, Basis vor Varianten */
const ORDER = new Map(
	registry
		.flatMap((b) => [b.id, ...b.variants.map((v) => variantId(b, v.key))])
		.map((id, i) => [id, i])
);

/** Platzhalter der Seite. Bewusst nur Modelle derselben Konstruktion (3xx ohne 309/350, 14x ohne 148A). */
const WILDCARDS: Record<string, string[]> = {
	'12x': ['125', '126', '127'],
	'14x': ['145', '146', '147'],
	'16x': ['160', '165', '166'],
	'28x': ['280'],
	'29x': ['290', '295'],
	'31x': ['316', '318'],
	'32x': ['320', '321', '325'],
	'3xx': ['316', '318', '320', '321', '325'],
	'52x': ['520', '521'],
	'5xx': ['520', '521'],
	'8xx': ['800', '810', '850'],
	'8x0': ['800', '810', '850'],
	'90x': ['903', '905', '907'],
	'9xx': ['903', '905', '907'],
	'201x': ['2010', '2015'],
	'203x': ['2030', '2035']
};

/** eindeutige Tippfehler und Kurzformen der Seite */
const NUMBER_ALIASES: Record<string, string> = {
	'102': '102a',
	'103': '103a',
	'148': '148a',
	'227': '226',
	'402': '402dd',
	'403': '403dd',
	'404': '404dd'
};

// ---------------------------------------------------------------- Scanner

/** Vereinheitlicht Leerzeichen, Striche und Malzeichen */
function normalize(text: string): string {
	return text
		.replace(/[®™©]/g, '')
		.replace(/[\u00a0\u2000-\u200a\u202f\t]/g, ' ')
		.replace(/[\u2010-\u2015\u2212]/g, '-')
		.replace(/×/g, 'x')
		.replace(/ {2,}/g, ' ');
}

/** Regex an fester Position anwenden */
function at(re: RegExp, text: string, pos: number): RegExpExecArray | null {
	re.lastIndex = pos;
	return re.exec(text);
}

const SEPARATOR =
	/\s*(?:(?:[/,+&]|\)\s*[,/+]|(?:und|u\.?|oder|or|and|sowie|bzw\.?|auch|als Ersatz|für|den|die|Thorens)(?![\wäöüß]))\s*)+/iy;
/** Zahl mit Einheit, Preis oder Maß ist kein Modell; auch "110/220V" */
const MEASURE =
	/\s*(?:[.,]\s?-|[.,]\d{1,2}(?!\d)|x\s?\d|["″”])|(?:\s*[/-]\s*\d+)*\s*(?:[€%°]|(?:EUR|Euro|[mcµ]?m|k?g|ml|mA|V(?:AC|DC|A)?|W|Hz|Ohm|U\/?min|Stück|Stk)(?![\wäöüß]))/iy;

const ROMAN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi'];
const toMk = (s: string) => (/^\d$/.test(s) ? Number(s) : ROMAN.indexOf(s.toLowerCase()));

const MK_FIRST = /[ ]?[-(]?[ ]?MK+[ -]?(III|II|IV|I|VI|V|[1-6])(?![\w])/iy;
/** römische Zahl ohne MK ("TD126 I+II"); V/VI allein wäre zu mehrdeutig (Volt) */
const ROMAN_FIRST = /[ ]?\(?(III|II|IV|I)(?![\w])/y;
const MK_NEXT =
	/\)?\s*([/+&,-]|und|u\.?|bis)\s*(?:frühe\s+|späte\s+)?(?:MK+[ -]?)?(III|II|IV|I|VI|V|[1-6])(?![\w]|\.\d)/iy;

/** Liest eine MK-Gruppe wie "MKII + III", "MK I -III", "MK1-3", "I/II/IV" */
function readMk(text: string, pos: number, allowBareRoman: boolean) {
	const first = at(MK_FIRST, text, pos) ?? (allowBareRoman ? at(ROMAN_FIRST, text, pos) : null);
	if (!first) return null;
	const digits = /\d/.test(first[1]);
	const found = [toMk(first[1])];
	let end = pos + first[0].length;
	let next: RegExpExecArray | null;
	while ((next = at(MK_NEXT, text, end))) {
		// Ziffern nur als Fortsetzung von Ziffern oder mit eigenem "MK"
		if (/\d/.test(next[2]) && !/MK/i.test(next[0]) && !(digits && /[-+/&]/.test(next[1]))) break;
		const value = toMk(next[2]);
		if (next[1] === '-' || next[1] === 'bis')
			for (let n = found[found.length - 1] + 1; n < value; n++) found.push(n);
		found.push(value);
		end += next[0].length;
	}
	return { keys: [...new Set(found)].map((n) => `mk${ROMAN[n]}`), end };
}

interface Item {
	bases: BaseDef[];
	/** null = keine Version genannt */
	variants: string[] | null;
	wildcard: boolean;
	/** eigenes "TD"/"Ur" davor: Grenze für nachgestellte Versionsangaben */
	prefixed: boolean;
}

const NUMBER = /(Ur[ -]?)?(TD[ -]?)?(\d{4}|\d{3}(?!x)|\d{1,3}x{1,2}(?![\dx])|8x0)(?!\d)/iy;
const EMT = /EMT[ -]?(\d{3})(?!\d)/iy;
const EMT_NUMBERS = /(?:928|929|930|938|948|950|997)(?!\d)/y;
const PHONOSOPHIE =
	/Phono?so?ph?h?ie\s*(?:No[:.]?\s*)?(?:P?([1-3])(?!\d|[.,]\d)((?:\s*[-+,/&]\s*P?[1-3](?![\d.x]))*))?/iy;
const NAME =
	/(Ambian?ce|Ambience|Concrete|Phantasie|Prestige|Music on Vinyl|Jubilee|Centennial|Mini(?! ?DIN)|(?:The )?Reference II(?! ?I)(?: Double Drive)?|(?:The )?(?:Reference )?Double Drive|New Reference|Reference|140th Anniversary)(?![\wäöüß])/iy;
/** nachgestellte Varianten, die sich auf die letzte Nummer der Liste beziehen */
const LOOSE_VARIANT = /(Exclusiv\w*|Spezial|BC|MK+[ -]?(?:III|II|IV|I|VI|V|[1-6]))(?![\wäöüß])/iy;
const FIRST_SERIES =
	/\s*\(?\s*(?:ohne MK|kein MK|erste\w? Serie|alte Serie|Serie I(?![\w])|Ur-Version)/iy;

/** Liest eine Modellnummer samt Versionszusätzen ab `pos` */
function readNumber(
	text: string,
	pos: number,
	needPrefix: boolean
): { item: Item; ur: boolean; ownUr: boolean; end: number; spacedMk: boolean } | null {
	const m = at(NUMBER, text, pos);
	if (!m || (needPrefix && !m[2])) return null;
	let end = pos + m[0].length;
	let key = m[3].toLowerCase();
	const ownUr = !!m[1];
	// "Ur TD160/ 145" gilt für die Folgenummern mit, "Ur170/ 180" nur für sich
	const ur = ownUr && !!m[2];
	const prefixed = ownUr || !!m[2];
	if (!m[2] && at(MEASURE, text, end)) return null;

	const wild = WILDCARDS[key];
	if (wild) {
		const mk = readMk(text, end, false);
		const bases = wild.map((k) => byKey.get(k)!);
		return {
			item: {
				bases: mk ? bases.filter((b) => mk.keys.some((k) => hasVariant(b, k))) : bases,
				variants: mk?.keys ?? null,
				wildcard: true,
				prefixed
			},
			ur,
			ownUr,
			end: mk?.end ?? end,
			spacedMk: !!mk && text[end] === ' '
		};
	}

	// Buchstaben, die zur Modellnummer selbst gehören
	const letters = at(/ ?(DD)(?![\w])|A(?![\w])/iy, text, end);
	if (letters) {
		const withLetters = key + letters[0].trim().toLowerCase();
		if (byKey.has(withLetters)) {
			key = withLetters;
			end += letters[0].length;
		}
	}
	key = byKey.has(key) ? key : (NUMBER_ALIASES[key] ?? key);
	const base = byKey.get(key);
	if (!base) return null;

	const variants = new Set<string>();
	const add = (k: string) => variants.add(k);
	let spacedMk = false;

	const dash = at(/-([12])(?:\s*[+/]\s*-?([12]))?(?![\dx]|[.,]\d)/y, text, end);
	if (dash && hasVariant(base, '1')) {
		add(dash[1]);
		if (dash[2]) add(dash[2]);
		end += dash[0].length;
	}

	const word = at(
		/ ?(SUPER|Super|SPEZIAL|Spezial|[Ee]xcl(?:usiv\w*)?|Centennial|Jubilee|140th Anniversary|ATR|HD|LB|BC|[BEeSs](?=MK|[^\wäöüß.]|\.?$))(?![a-zäöüß]|[A-LN-Z])/y,
		text,
		end
	);
	if (word) {
		let k = word[1].toLowerCase();
		if (k.startsWith('excl')) k = 'exclusiv';
		if (k === '140th anniversary') k = '140th-anniversary';
		if (k === 'bc' && base.id === 'td-160') k = 'b';
		const spaced = word[0].startsWith(' ');
		// "TD160 S" gilt, einzelne Kleinbuchstaben nach Leerzeichen nicht
		if (hasVariant(base, k) && !(spaced && /^[a-z]$/.test(word[1]))) {
			add(k);
			end += word[0].length;
		}
	}

	const hasMk = base.variants.some((v) => v.key.includes('mk'));
	const mk = readMk(text, end, hasMk && !variants.size);
	if (mk) {
		spacedMk = text[end] === ' ' && !variants.size;
		const serieS = base.id === 'td-160' && (variants.has('s') || !variants.size);
		for (const k of mk.keys) {
			if (hasVariant(base, k) && !variants.has('s')) add(k);
			else if (serieS && hasVariant(base, `s-${k}`)) {
				variants.delete('s');
				add(`s-${k}`);
			} else if (!variants.size) add('?'); // unbekannte Version: nur Basis
		}
		end = mk.end;
	}

	return {
		item: { bases: [base], variants: variants.size ? [...variants] : null, wildcard: false, prefixed },
		ur,
		ownUr,
		end,
		spacedMk
	};
}

/** Urversion einer Nummer, sofern der Shop sie unterscheidet */
const original = (b: BaseDef) => ['mki', 'ur'].find((k) => hasVariant(b, k));

/**
 * Liest ab `start` eine zusammenhängende Aufzählung ("TD104/ 105 und 110, Ambiance/ 325").
 * Nackte Zahlen zählen nur hier drin; andere Wörter, TP…, TX…, MM… beenden die Liste.
 */
function readRun(text: string, start: number): { items: Item[]; end: number } {
	const items: Item[] = [];
	let pos = start;
	let end = start;
	let mode: 'td' | 'emt' = 'td';
	let ur = false;

	const pushNamed = (id: string) =>
		items.push({ bases: [byKey.get(id)!], variants: null, wildcard: false, prefixed: true });
	const pushVariant = (key: string, variant: string) =>
		items.push({ bases: [byKey.get(key)!], variants: [variant], wildcard: false, prefixed: true });
	/** Versionsangabe rückwirkend auf die nackten Nummern davor anwenden ("TD110/115 MKI") */
	const distribute = (keys: string[], from: number) => {
		for (let i = from; i >= 0; i--) {
			const item = items[i];
			if (item.variants) break;
			const known = keys.filter((k) => item.bases.some((b) => hasVariant(b, k)));
			if (known.length) {
				item.variants = known;
				if (item.wildcard)
					item.bases = item.bases.filter((b) => known.some((k) => hasVariant(b, k)));
			}
			if (item.prefixed) break;
		}
	};

	for (;;) {
		const first = pos === start;
		let m: RegExpExecArray | null;
		const number = mode === 'td' || !first ? readNumber(text, pos, (first && !/\d/.test(text[pos])) || mode === 'emt') : null;
		if (number) {
			mode = 'td';
			// "Ur TD160/ 145/ 165": gilt weiter bis zum nächsten eigenen Präfix
			if (number.item.prefixed) ur = number.ur;
			const isUr = ur || number.ownUr;
			const item = number.item;
			if (isUr && !item.variants) {
				const key = original(item.bases[0]);
				if (key) item.variants = [key];
			}
			items.push(item);
			if (number.spacedMk && !item.prefixed) distribute(item.variants ?? [], items.length - 2);
			pos = number.end;

			// Bereich "TD316-321"
			const range = at(/ ?- ?(\d{3})(?!\d)/y, text, pos);
			if (range && !item.variants && !at(MEASURE, text, pos + range[0].length)) {
				const from = Number(/\d+/.exec(item.bases[0].id)![0]);
				const to = Number(range[1]);
				if (byKey.has(range[1]) && to > from && to - from <= 10) {
					for (let n = from + 1; n <= to; n++) {
						const base = byKey.get(String(n));
						if (base)
							items.push({ bases: [base], variants: null, wildcard: false, prefixed: false });
					}
					pos += range[0].length;
				}
			}
		} else if ((m = at(EMT, text, pos))) {
			mode = 'emt';
			if (byKey.has(`emt-${m[1]}`)) pushNamed(`emt-${m[1]}`);
			pos += m[0].length;
		} else if (mode === 'emt' && !first && (m = at(EMT_NUMBERS, text, pos))) {
			if (at(MEASURE, text, pos + m[0].length)) break;
			if (byKey.has(`emt-${m[0]}`)) pushNamed(`emt-${m[0]}`);
			pos += m[0].length;
		} else if ((m = at(PHONOSOPHIE, text, pos))) {
			const nums = m[1] ? [Number(m[1])] : [1, 2, 3];
			for (const more of (m[2] ?? '').matchAll(/([-+,/&])\s*P?(\d)/gi)) {
				if (more[1] === '-') for (let n = nums[nums.length - 1] + 1; n < +more[2]; n++) nums.push(n);
				nums.push(Number(more[2]));
			}
			for (const n of nums) pushNamed(`phonosophie-p${n}`);
			pos += m[0].length;
		} else if (!first && (m = at(/P([1-3])(?![\w])/y, text, pos))) {
			pushNamed(`phonosophie-p${m[1]}`);
			pos += m[0].length;
		} else if ((m = at(NAME, text, pos))) {
			const name = m[1].toLowerCase();
			if (name === 'jubilee') pushVariant('147', 'jubilee');
			else if (name === 'centennial') pushVariant('126', 'centennial');
			else if (name === '140th anniversary') pushVariant('124dd', '140th-anniversary');
			else if (name === 'new reference') pushNamed('new-reference');
			else if (/reference ii|double drive/.test(name)) pushNamed('reference-ii');
			else if (/^ambi/.test(name)) pushNamed('ambiance');
			else pushNamed(name.replace(/ /g, '-'));
			pos += m[0].length;
		} else if (!first && (m = at(LOOSE_VARIANT, text, pos))) {
			// "TD280 und MKII, auch Exclusiv": letzte Nummer, die diese Variante kennt
			const mk = readMk(text, pos, false);
			const word = m[1].toLowerCase();
			const keys = mk ? mk.keys : [word.startsWith('excl') ? 'exclusiv' : word];
			const owner = items
				.flatMap((i) => i.bases)
				.findLast((b) => keys.some((k) => hasVariant(b, k)));
			if (!owner) break;
			items.push({
				bases: [owner],
				variants: keys.filter((k) => hasVariant(owner, k)),
				wildcard: false,
				prefixed: true
			});
			pos = mk ? mk.end : pos + m[0].length;
		} else break;

		end = pos;
		const firstSeries = at(FIRST_SERIES, text, pos);
		if (firstSeries) {
			for (let i = items.length - 1; i >= 0; i--) {
				const item = items[i];
				if (item.variants) break;
				const keys = [...new Set(item.bases.map(original))].filter((k) => k !== undefined);
				if (keys.length) item.variants = keys;
			}
			pos += firstSeries[0].length;
			end = pos;
		}
		const sep = at(SEPARATOR, text, pos);
		if (!sep) break;
		pos += sep[0].length;
	}
	return { items, end };
}

/** Startpunkte: "TD" + Ziffer, "160S MKV" ohne TD, EMT, benannte Modelle, "140er und 160er Serie" */
const START =
	/(?<![\wäöüß])(?:(?:Ur[ -]?)?TD[ -]?\d|\d{3}(?=S? ?MK ?[IV])|EMT[ -]?\d{3}|Phono?so?ph?h?ie|Ambian?ce|Ambience|Concrete|Phantasie|Prestige|Music on Vinyl|Jubilee|Centennial|(?<=Thorens )Mini(?! ?DIN)|(?:The |New )?Reference(?![\wäöüß])|Double Drive|140th Anniversary)/gi;
const NEGATED =
	/(?<![\wäöüß])(?:nicht|außer|ausser)\s+(?:(?:passend|geeignet|kompatibel|verwendbar|für|bei|beim|mit|am|an|zu|zum|den|die|dem|der|Thorens)\s+)*$/i;
const SERIES_WILDCARD =
	/(?<![\w-])((?:\d{2}0er|\d{2}x)(?:\s*(?:und|oder|bzw\.|[,/+-])\s*(?:\d{2}0er|\d{2}x))*)[ -]*(?:Serien?|Reihe|Modelle?)(?![\wäöüß])/gi;

/** Vorgaben für Seiten, deren Teile das Modell oft nicht wiederholen */
const CONTEXT_DEFAULTS: Record<string, string[]> = {
	'reference-ii-rolf-kelch': ['reference-ii'],
	'thorens-reference-prestige': ['prestige', 'reference']
	// 'thorens-consequence-serie' absichtlich ohne: dort gibt es nur HiFi-Elektronik (TCD, TTP, TIA …)
};

function sortIds(ids: Iterable<string>): string[] {
	return [...ids].sort((a, b) => ORDER.get(a)! - ORDER.get(b)!);
}

/** IDs prüfen, "*" zu allen Versionen auflösen und die Basis "(alle Versionen)" ergänzen */
export function expandModels(specs: string[]): string[] {
	const result = new Set<string>();
	for (const spec of specs) {
		const id = spec.replace('*', '');
		const base = registry.find((b) => b.id === id || b.variants.some((v) => variantId(b, v.key) === id));
		if (!base) throw new Error(`Unbekanntes Modell: ${id}`);
		result.add(base.id).add(id);
		if (spec.endsWith('*'))
			for (const v of base.variants) if (!v.standalone) result.add(variantId(base, v.key));
	}
	return sortIds(result);
}

/**
 * Modell-IDs aller im Text genannten Plattenspieler, dedupliziert und in Anzeigereihenfolge.
 * `text` = Titel + "\n" + Beschreibung als Klartext.
 */
export function detectModels(text: string, context?: { categoryId?: string }): string[] {
	const source = normalize(text);
	/** ausdrücklich genannte Varianten */
	const explicit = new Set<string>();
	/** über die nackte Nummer erschlossene Varianten und alle Basen */
	const implied = new Set<string>();
	const excluded = new Set<string>();

	const collect = (items: Item[], negated: boolean) => {
		// Regel 3 nur neben MK-/"-1"-Versionen: "TD280/ Exclusiv" meint weiter alle TD 280
		const withVariants = new Set(
			items.flatMap((i) =>
				!i.wildcard && i.variants?.some((k) => /mk|^\d$/.test(k)) ? i.bases.map((b) => b.id) : []
			)
		);
		for (const { bases, variants } of items) {
			for (const base of bases) {
				const known = (variants ?? []).filter((k) => hasVariant(base, k));
				if (negated) {
					if (known.length) for (const k of known) excluded.add(variantId(base, k));
					else if (!variants) {
						excluded.add(base.id);
						for (const v of base.variants) excluded.add(variantId(base, v.key));
					}
					continue;
				}
				implied.add(base.id);
				for (const k of known) {
					explicit.add(variantId(base, k));
					// "TD160S" umfasst S MKIV und S MKV
					if (k === 's')
						for (const v of base.variants)
							if (v.key.startsWith('s-')) implied.add(variantId(base, v.key));
				}
				if (variants) continue;
				if (withVariants.has(base.id)) {
					const key = original(base);
					if (key) explicit.add(variantId(base, key));
				} else {
					for (const v of base.variants)
						if (!v.standalone) implied.add(variantId(base, v.key));
				}
			}
		}
	};

	START.lastIndex = 0;
	let m: RegExpExecArray | null;
	while ((m = START.exec(source))) {
		const run = readRun(source, m.index);
		if (run.items.length)
			collect(run.items, NEGATED.test(source.slice(Math.max(0, m.index - 60), m.index)));
		START.lastIndex = Math.max(run.end, m.index + m[0].length);
	}
	for (const match of source.matchAll(SERIES_WILDCARD)) {
		const items = match[1].match(/\d{2}(?:0er|x)/gi)!.flatMap((token) => {
			const digits = token.slice(0, 2);
			const list = WILDCARDS[`${digits}x`] ?? WILDCARDS[`${digits[0]}xx`];
			if (!list || (token.endsWith('0er') && digits[0] === '2')) return []; // "200er Serie" = Elektronik
			return [{ bases: list.map((k) => byKey.get(k)!), variants: null, wildcard: true, prefixed: true }];
		});
		collect(items, NEGATED.test(source.slice(Math.max(0, match.index - 60), match.index)));
	}

	const result = new Set(explicit);
	for (const id of implied) if (!excluded.has(id)) result.add(id);
	if (!result.size && !excluded.size && context?.categoryId)
		return sortIds(CONTEXT_DEFAULTS[context.categoryId] ?? []);
	return sortIds(result);
}

// ---------------------------------------------------------------- Tonarme

/** Nummern echter Tonarme; TP55/60/62–65/68/70/95/96 sind Headshells oder Armrohre */
const TONEARMS = new Set(
	(
		'11 13 13A 14 16 16L 19 19-1 19-2 20 21 22 25 28 29 30 35 40 41 42 50 71 72 82 ' +
		'90 90A 90L 90SF 92 95A 97 120 124 150 160 250 300'
	).split(' ')
);
const TP_PARTS = new Set('55 60 62 63 64 65 68 70 95 96'.split(' '));
/** TP28 mit eckiger (SQ, auch "TP28/3") oder runder Basis (RB): Teile sind nicht austauschbar */
const TP28_BASE = /(?:\/3(?!\d))? ?\(?(SQ|RB|runde Basis)|\/3(?!\d)/iy;
const TP_START = /(?<![A-Za-z0-9])TP ?\d{2,3}/gi;
const TP_ITEM = /(TP ?)?(\d{2,3})(?!\d)(?: ?(SF|A|L)(?![A-Za-z])|(-[12])(?!\d))?/iy;

/** Tonarm-Bezeichnungen wie auf der Seite, vereinheitlicht: "TP16 MKIII", "TP90", "SME" */
export function detectTonearms(text: string): string[] {
	const source = normalize(text);
	const found = new Set<string>();

	TP_START.lastIndex = 0;
	let start: RegExpExecArray | null;
	while ((start = TP_START.exec(source))) {
		let pos = start.index;
		let end = pos + start[0].length;
		for (;;) {
			const m = at(TP_ITEM, source, pos);
			if (!m || (!m[1] && at(MEASURE, source, pos + m[0].length))) break;
			let next = pos + m[0].length;
			let number = m[2] === '09' ? '90' : m[2]; // Tippfehler "TP09SF"
			// "TP95-TD148A" ist der TP95A
			const suffix = (m[3] ?? m[4] ?? '').toUpperCase();
			if (number === '95' && !suffix && /^-TD148/.test(source.slice(next))) number = '95A';
			const name = TONEARMS.has(number + suffix) ? number + suffix : number;
			const known = TONEARMS.has(name);
			if (!known && !TP_PARTS.has(name)) break;

			const mk = /^1[16]$/.test(name) ? readMk(source, next, true) : null;
			if (mk) next = mk.end;
			const base28 = name === '28' ? at(TP28_BASE, source, next) : null;
			// "Headshell TP50" ist das gleichnamige Headshell, nicht der Tonarm
			const isHeadshell =
				name === '50' && /H(?:ea|a)dshell (?:Thorens )?$/i.test(source.slice(0, pos));
			if (known && !isHeadshell) {
				if (base28) found.add(/^r/i.test(base28[1] ?? '') ? 'TP28 RB' : 'TP28 SQ');
				else if (mk) for (const k of mk.keys) found.add(`TP${name} ${k.toUpperCase()}`);
				else found.add(`TP${name}`);
			}
			end = next;
			const sep = at(SEPARATOR, source, next);
			if (!sep) break;
			pos = next + sep[0].length;
		}
		TP_START.lastIndex = end;
	}

	// Fremdarme nur bei klarem Tonarm-Bezug, nicht bei "SME Anschluss/Stecker"
	if (
		/(?<!\w)SME[ -]?(?:3\d{2,3}|IV|V(?!\w)|\d{1,2}(?:\/10)? ?["″”]|\(?(?:Montagea|A)us?schnitt|cutout|Arm\b|Tonarm)/i.test(
			source
		)
	)
		found.add('SME');
	for (const m of source.matchAll(/(?<!\w)EMT[ -]?(929|997)(?!\d)/gi)) found.add(`EMT ${m[1]}`);
	if (/(?<!\w)Koshin GST/i.test(source)) found.add('Koshin GST-801');
	if (/(?<!\w)Rega ?\/? ?(?:Thorens )?RB ?\d{3}/i.test(source)) found.add('Rega RB');

	return [...found].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
}

// ---------------------------------------------------------------- Ausgabe

/** Schreibweisen für die Suche: "TD126MKIII", "TD126 MKIII", "TD126 MK3" … */
function variantAliases(base: BaseDef, v: VariantDef): string[] {
	const compact = base.aliases[0];
	const joined = /^\d$/.test(v.key) ? `${compact}-${v.label}` : `${compact}${v.label}`;
	const out = [joined, joined.replace(/ /g, ''), `${compact} ${v.label}`];
	const roman = /mk([iv]+)$/.exec(v.key)?.[1];
	if (roman) {
		const digit = String(ROMAN.indexOf(roman));
		for (const a of [...out]) out.push(a.replace(/MK[IV]+$/, `MK${digit}`));
		out.push(`${compact} ${v.label.replace(/MK/, 'MK ')}`);
	}
	return [...new Set([...out, ...(v.aliases ?? [])])];
}

/** Modelle mit mindestens einem Teil, sortiert nach Serie, Nummer, Version */
export function buildModels(
	counts: Map<string, number>,
	tonearmsOf: (modelId: string) => string[] = () => []
): Model[] {
	const models: Model[] = [];
	for (const base of registry) {
		const variants = base.variants.filter((v) => (counts.get(variantId(base, v.key)) ?? 0) > 0);
		const partCount = counts.get(base.id) ?? 0;
		if (partCount > 0)
			models.push({
				id: base.id,
				name: variants.length ? `${base.name} (alle Versionen)` : base.name,
				series: base.series,
				aliases: base.aliases,
				tonearms: tonearmsOf(base.id),
				partCount
			});
		for (const v of variants) {
			const id = variantId(base, v.key);
			models.push({
				id,
				name: /^\d$/.test(v.key) ? `${base.name}-${v.label}` : `${base.name} ${v.label}`,
				series: base.series,
				aliases: variantAliases(base, v),
				tonearms: tonearmsOf(id),
				partCount: counts.get(id)!
			});
		}
	}
	return models;
}
