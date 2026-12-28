/** Beispieldaten für die UI-Entwicklung (MOCK_CATALOG=1), angelehnt an echte Einträge der Quelle. */
import type { Availability, Catalog, Model, Part, Price } from '#lib/types.ts';

const BASE = 'https://plattenspieler-reparatur.de';

const SERIES: Record<string, string[]> = {
	'TD 100er': ['TD 102 A', 'TD 103 A', 'TD 104', 'TD 105', 'TD 110', 'TD 115', 'TD 115 MKII'],
	'TD 120er': ['TD 121', 'TD 124', 'TD 124 DD', 'TD 125', 'TD 125 MKII', 'TD 126', 'TD 126 MKII', 'TD 126 MKIII', 'TD 126 Centennial', 'TD 127'],
	'TD 140er': ['TD 145', 'TD 145 MKII', 'TD 146', 'TD 147', 'TD 148 A'],
	'TD 150er': ['TD 150', 'TD 150 MKII', 'TD 158'],
	'TD 160er': ['TD 160', 'TD 160 MKII', 'TD 160 Super', 'TD 160 HD', 'TD 165', 'TD 166', 'TD 166 MKII', 'TD 166 MKV'],
	'TD 200er': ['TD 203', 'TD 206', 'TD 209', 'TD 226', 'TD 240 MKII', 'TD 280', 'TD 280 MKIV', 'TD 290', 'TD 295 MKIV'],
	'TD 300er': ['TD 309', 'TD 316', 'TD 318', 'TD 318 MKIII', 'TD 320', 'TD 320 MKIII', 'TD 321', 'TD 325', 'TD 350'],
	'TD 500er': ['TD 520', 'TD 520 S', 'TD 521', 'TD 524', 'TD 535', 'TD 550'],
	'TD 800/900er': ['TD 800', 'TD 903', 'TD 907'],
	'TD 1500/1600er': ['TD 1500', 'TD 1600', 'TD 1601'],
	'TD 2000/3000er': ['TD 2001', 'TD 2010', 'TD 2030', 'TD 3001'],
	'Prestige und Reference': ['Prestige', 'Reference']
};

const slug = (text: string) =>
	text
		.toLowerCase()
		.replaceAll('ä', 'ae')
		.replaceAll('ö', 'oe')
		.replaceAll('ü', 'ue')
		.replaceAll('ß', 'ss')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

const allModels: Model[] = Object.entries(SERIES).flatMap(([series, names]) =>
	names.map((name) => ({
		id: slug(name),
		name,
		series,
		aliases: name.startsWith('TD ')
			? [name.replaceAll(' ', ''), name.replace('TD ', 'TD').replace('MKIII', 'MK3').replace('MKII', 'MK2')]
			: [`Thorens ${name}`],
		tonearms: name === 'TD 160 MKII' ? ['TP16 MKII'] : [],
		partCount: 0
	}))
);
const LONG_LIST = allModels.slice(0, 40).map((m) => m.name);

const CATEGORIES: Record<string, [name: string, modified: string]> = {
	'thorens-abdeckhauben': ['Abdeckhaube', '2026-12-10T11:49:24'],
	'thorens-antrieb': ['Antrieb', '2026-12-21T10:40:08'],
	'thorens-elektronik': ['Elektronik', '2026-12-10T15:21:48'],
	'thorens-gehaeuse': ['Gehäuse', '2026-12-23T18:29:35'],
	'thorens-innere-teile': ['Innere Teile', '2026-12-10T16:17:47'],
	'thorens-tonarm': ['Tonarm', '2026-12-27T10:59:56'],
	'thorens-tonabnehmer': ['Tonabnehmer', '2026-08-20T14:21:58'],
	'thorens-zubehoer': ['Zubehör', '2026-12-10T16:01:24']
};

type Extra = {
	text?: string;
	art?: string[];
	prices?: Price[];
	state?: Availability;
	img?: string[];
	arms?: string[];
};

function part(cat: string, title: string, amount: number | null, models: string[], extra: Extra = {}): Part {
	const categoryId = `thorens-${cat}`;
	const prices = extra.prices ?? (amount === null ? [] : [{ amount }]);
	return {
		id: `${categoryId}-${slug(title)}`,
		title,
		description: extra.text ?? '',
		articleNumbers: extra.art ?? [],
		prices,
		availability: extra.state ?? (prices.length ? 'available' : 'unknown'),
		images: (extra.img ?? []).map((i) => `${BASE}/wp-content/uploads/${i}`),
		categoryId,
		modelIds: models.map(slug),
		tonearms: extra.arms ?? [],
		tonearmModelIds: [],
		sourceUrl: `${BASE}/${categoryId}/#:~:text=${encodeURIComponent(title).replaceAll('-', '%2D')}`
	};
}

const parts: Part[] = [
	part('abdeckhauben', 'Abdeckhaube Thorens TD 160 / TD 166, klar', 129, ['TD 160', 'TD 160 MKII', 'TD 160 Super', 'TD 165', 'TD 166', 'TD 166 MKII'], { text: 'Neuanfertigung aus 4 mm Acrylglas, Kanten poliert, ohne Scharniere. Die vorhandenen Scharniere können übernommen werden; die Bohrungen sind bereits gesetzt. Versand nur im Originalkarton, daher etwas höhere Versandkosten.', img: ['2021/03/CIMG5206-2-800x584.jpg'], prices: [{ amount: 129, original: 149 }] }),
	part('abdeckhauben', 'Abdeckhaube TD126 MKI-III', 169, ['TD 126', 'TD 126 MKII', 'TD 126 MKIII'], { text: 'rauchgrau, 3 mm', img: ['2021/03/CIMG5207-2-800x425.jpg'], art: ['7832200'] }),
	part('abdeckhauben', 'Haubenscharnier Paar', 39, LONG_LIST, { text: 'Links und rechts verwendbar, stramme Ausführung.', art: ['6855114'], prices: [{ amount: 39, label: 'Paar' }, { amount: 22, label: 'Einzelstück' }], img: ['2023/01/CIMG6755-2-800x543.jpg'] }),
	part('abdeckhauben', 'Haube TD124DD offen', null, ['TD 124 DD'], { img: ['2023/11/HaubeTD124DDoffen.jpg'] }),
	part('abdeckhauben', 'Gummipuffer für Abdeckhauben', 1.5, [], { text: 'selbstklebend, transparent', prices: [{ amount: 1.5 }, { amount: 5, label: '4er-Set' }] }),
	part('antrieb', 'Antriebsriemen Original Thorens', 24, LONG_LIST, { art: ['6800637'], text: 'Für alle Riemenantriebe mit Innenteller. Geschliffen, Gleichlauf geprüft.', prices: [{ amount: 24 }, { amount: 21, label: 'ab 2 Stück' }], img: ['2024/07/CIMG7892.jpg'] }),
	part('antrieb', 'Motor 16V AC für TD145/146/147/160/165/166', 119, ['TD 145', 'TD 146', 'TD 147', 'TD 160', 'TD 165', 'TD 166'], { art: ['7862050'], img: ['2020/04/motor-oben-600x469.jpg', '2020/04/motor-unten-600x380.jpg'], text: 'Synchronmotor, überholt und neu geschmiert, 12 Monate Gewährleistung.' }),
	part('antrieb', 'Motorpulley TD126 MKIII', 47, ['TD 126 MKIII'], { art: ['6834070'], state: 'last', text: 'letztes Stück' }),
	part('antrieb', 'Riemengabel TD126 MKIII', 19, ['TD 126 MKIII'], { art: ['6834049'] }),
	part('antrieb', 'Riemengabel, Riemenumwerfer Thorens TD14x und TD16x', 29, ['TD 145', 'TD 146', 'TD 147', 'TD 160', 'TD 165', 'TD 166'], { art: ['6855077'], text: 'NOS', prices: [{ amount: 29 }, { amount: 39, label: 'inkl. Bremsbelag (6855210)' }] }),
	part('antrieb', 'Reibrad TD 124', 89, ['TD 124', 'TD 121'], { state: 'soldout', img: ['2021/08/CIMG5591-800x600.jpg'] }),
	part('antrieb', 'Lageröl 10 ml', 9, [], { text: 'Für Tellerlager und Motorlager. Mit Dosiernadel.' }),
	part('antrieb', 'Tellerlager TD 1600', 98, ['TD 1600', 'TD 1601'], { state: 'last' }),
	part('elektronik', 'Steuerplatine TD126 MKIII revidiert', 249, ['TD 126 MKIII'], { art: ['7834010'], text: 'Im Tausch gegen Ihre defekte Platine. Alle Elektrolytkondensatoren, Trimmer und Relais erneuert, Drehzahlen 33/45/78 abgeglichen. Bitte die alte Platine gut verpackt einsenden, Bruchstellen oder abgerissene Leiterbahnen werden gesondert berechnet. Der Einbau ist gesteckt und ohne Lötarbeiten möglich.', prices: [{ amount: 249, label: 'im Tausch' }, { amount: 349, label: 'ohne Tausch' }], img: ['2020/12/CIMG4957-2-683x800.jpg'] }),
	part('elektronik', 'Steckernetzteil 16V AC', 45, ['TD 280', 'TD 290', 'TD 316', 'TD 318', 'TD 320', 'TD 2001', 'TD 3001'], { art: ['6822016'], img: ['2020/05/CIMG4110-2-600x507.jpg'] }),
	part('elektronik', 'Kondensatorsatz TD125', 22, ['TD 125', 'TD 125 MKII'], { text: 'Vollständiger Satz für die Motorelektronik inkl. Transistoren' }),
	part('elektronik', 'Glimmlampe Stroboskop', 14, ['TD 125', 'TD 125 MKII', 'TD 126', 'TD 126 MKII', 'TD 126 MKIII'], { art: ['4132011'], state: 'last' }),
	part('elektronik', 'Magnetspule komplett', null, ['TD 318', 'TD 320', 'TD 520'], { art: ['7646020'], state: 'soldout', text: 'Spule 4500 Wdg. Cul-Draht 0,09, ca. 600 Ohm' }),
	part('elektronik', 'Cinchkabel mit Erdung, 1,2 m', 49, []),
	part('gehaeuse', 'Taster lang komplett für TD316/318/320/321/520/521', 19, ['TD 316', 'TD 318', 'TD 320', 'TD 321', 'TD 520', 'TD 521'], { art: ['7646012'], img: ['2019/11/7646012-Taster-kpl-600x399.jpg'] }),
	part('gehaeuse', 'Taster kurz komplett für TD280/290/295/2001/3001', 17, ['TD 280', 'TD 290', 'TD 295 MKIV', 'TD 2001', 'TD 3001'], { art: ['7646010'] }),
	part('gehaeuse', 'Knopf Mode Thorens TD126 MKI-II mit Pfeil', null, ['TD 126', 'TD 126 MKII'], { art: ['7823104'], state: 'soldout', text: 'geriffelt, Alu Kunststoff Mix' }),
	part('gehaeuse', 'Knöpfe Thorens TD126 MKIII', 29, ['TD 126 MKIII'], { text: 'schwarz/silber, Alu und geriffelter Kunststoff, 3er Set', img: ['2025/08/CIMG0453.jpg'] }),
	part('gehaeuse', 'Drucktasterhülse Chrom', 39, ['TD 550'], { art: ['62204051'], text: 'ohne Innenleben', img: ['2022/06/CIMG6122-2-718x800.jpg'] }),
	part('gehaeuse', 'Gerätefüße gedämpft', 48, ['TD 160', 'TD 166', 'TD 318', 'TD 320'], { text: '4er-Set, höhenverstellbar', prices: [{ amount: 48, original: 58, label: '4er-Set' }] }),
	part('gehaeuse', 'Zarge TD 160 Nussbaum', null, ['TD 160', 'TD 160 MKII'], { text: 'Furnier nach Wahl, Lieferzeit etwa vier Wochen.' }),
	part('innere-teile', 'Schaltscheibe rechts', 12, ['TD 145', 'TD 146', 'TD 147'], { art: ['6848002', '6862012'], text: 'Lift mit Haltemagnet' }),
	part('innere-teile', 'Druckfeder', 4, [], { art: ['4321032'] }),
	part('innere-teile', 'Zugfeder el. Lifteinheit (für Lifthebel) D=5, L=10, Draht=0,5', 5, ['TD 318', 'TD 320'], { art: ['4320033'] }),
	part('innere-teile', 'Lifteinheit TD126/127/226/524 komplett revidiert', 198, ['TD 126', 'TD 126 MKII', 'TD 126 MKIII', 'TD 127', 'TD 226', 'TD 524'], { art: ['7832032'], text: 'Gehäuse, Motormembranen, Riemen; wie neu' }),
	part('innere-teile', 'Motoraufhängung gefräst für Lift TD524 + Prestige', 19, ['TD 524', 'Prestige'], { art: ['6950281'] }),
	part('innere-teile', 'Bowdenzug komplett', 38, ['TD 2001', 'TD 520', 'TD 521'], { art: ['6646034', '6646534', '6883006'], prices: [{ amount: 38, label: 'Länge 195/235' }, { amount: 38, label: 'Länge 240/270' }, { amount: 38, label: 'Länge 260/290' }] }),
	part('tonarm', 'Headshell TP62 / TP63', 65, ['TD 126 MKIII', 'TD 160', 'TD 160 Super', 'TD 166 MKII'], { arms: ['TP62', 'TP63'], img: ['2020/07/CIMG4383-2-600x227.jpg'], state: 'last' }),
	part('tonarm', 'Tonarmlager-Set TP16', 59, ['TD 126 MKIII', 'TD 145', 'TD 160', 'TD 166'], { arms: ['TP16', 'TP16 MKII', 'TP16 MKIII'], text: 'Vier Spitzenlager mit Justierschrauben' }),
	part('tonarm', 'Einstellset TP90', 25, ['TD 321', 'TD 520', 'TD 521', 'TD 2001', 'TD 3001'], { arms: ['TP90'], img: ['2019/11/Einstellset-TP90-600x450.jpg'] }),
	part('tonarm', 'Tonarmrohr TP92', 120, ['TD 203', 'TD 206', 'TD 209', 'TD 309', 'TD 350', 'TD 550'], { arms: ['TP92'], art: ['S830-53'], prices: [{ amount: 120 }, { amount: 145, label: 'mit Kabel' }] }),
	part('tonarm', 'Antiskating-Gewicht mit Faden', 18, ['TD 160', 'TD 166', 'TD 280', 'TD 318'], { art: ['6858075'], img: ['2020/01/gibt-es-nicht.jpg'] }),
	part('tonabnehmer', 'Thorens SPU 124', 990, ['TD 124 DD'], { img: ['2021/03/20200910_Thorens-SPU-124_05_72-800x477.jpg'] }),
	part('tonabnehmer', 'Audio Technica AT-VM95ML', 169, [], { text: 'MicroLinear-Schliff, Ersatznadel VMN95ML' }),
	part('zubehoer', 'Plattenbürste Thorens', 19.9, [], { text: 'Kohlefaser', prices: [{ amount: 19.9, original: 24.9 }] }),
	part('zubehoer', 'Bedienungsanleitung TD 160 (Kopie)', 12, ['TD 160'], { text: 'deutsch, 16 Seiten' }),
	part('zubehoer', 'Stroboskopscheibe 33/45/78', null, [])
];

const count = (test: (p: Part) => boolean) => parts.filter(test).length;

export const mockCatalog: Catalog = {
	generatedAt: '2026-12-28T04:30:00.000Z',
	sourceUrl: `${BASE}/thorens-ersatzteile/`,
	categories: Object.entries(CATEGORIES).map(([id, [name, modified]]) => ({
		id,
		name,
		sourceUrl: `${BASE}/${id}/`,
		modified,
		partCount: count((p) => p.categoryId === id)
	})),
	models: allModels
		.map((m) => ({ ...m, partCount: count((p) => p.modelIds.includes(m.id)) }))
		.filter((m) => m.partCount > 0),
	parts
};
