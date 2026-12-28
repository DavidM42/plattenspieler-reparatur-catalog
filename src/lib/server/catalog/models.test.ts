import { describe, expect, it } from 'vitest';
import { buildModels, detectModels, detectTonearms } from '#lib/server/catalog/models.ts';

/** nur Basen: IDs ohne Varianten, für lange Aufzählungen */
const BASE = /^(?:td-\d+[a-z]*(?:-dd)?|emt-\d+|phonosophie-p\d|reference-ii|new-reference|music-on-vinyl|[a-z]+)$/;
const bases = (text: string) => detectModels(text).filter((id) => BASE.test(id));

const ALL_126 = [
	'td-126',
	'td-126-mki',
	'td-126-mkii',
	'td-126-mkiii',
	'td-126-mkiv',
	'td-126-centennial',
	'td-126-spezial'
];

describe('detectModels: Versionen', () => {
	it('nackte Nummer umfasst Basis und alle Varianten', () => {
		expect(detectModels('Zugentlastung TD126 Art:6832055')).toEqual(ALL_126);
	});

	it.each([
		['Riemengabel TD126 MKIII Art:6834049', ['td-126', 'td-126-mkiii']],
		['Pitch TD126MKKIII', ['td-126', 'td-126-mkiii']],
		['Motor TD 160 MK2, 4 Stück', ['td-160', 'td-160-mkii']],
		['Knopf Ein/Aus Thorens TD126 MKI-II mit Pfeil', ['td-126', 'td-126-mki', 'td-126-mkii']],
		[
			'Bodenwanne TD126 MK I –III Art:6832054',
			['td-126', 'td-126-mki', 'td-126-mkii', 'td-126-mkiii']
		],
		['geeignet für TD126 I+II+IV', ['td-126', 'td-126-mki', 'td-126-mkii', 'td-126-mkiv']],
		['TP13 auf TD150 I/II. Wenn der Arm', ['td-150', 'td-150-mki', 'td-150-mkii']],
		['Knopf Mode Thorens TD126 Centennial, schwarz', ['td-126', 'td-126-centennial']],
		['TD166 MKII/ V/ VI', ['td-166', 'td-166-mkii', 'td-166-mkv', 'td-166-mkvi']],
		['Tonarm für TD295 MK1-3', ['td-295', 'td-295-mki', 'td-295-mkii', 'td-295-mkiii']],
		['TD160 Super (silber mit Lift)', ['td-160', 'td-160-super']],
		['TD160S MKV', ['td-160', 'td-160-s-mkv']],
		['TD160 S MK V (schwarz)', ['td-160', 'td-160-s-mkv']],
		['Steuerplatine für 160S MKV OHNE Sensor', ['td-160', 'td-160-s-mkv']],
		['TD160SMKV, 2x', ['td-160', 'td-160-s-mkv']],
		['nur für TD160HD 49.-EUR', ['td-160', 'td-160-hd']],
		['TD280 Exclusiv Art:6643106', ['td-280', 'td-280-exclusiv']],
		[
			'Headshell für Thorens® TD190-2 und 240-2 für Tonarm TP19-1',
			['td-190', 'td-190-2', 'td-240', 'td-240-2']
		],
		[
			'TD520S/521S/321S 10mm',
			['td-321', 'td-321-s', 'td-520', 'td-520-s', 'td-521', 'td-521-s']
		]
	])('%s', (text, expected) => {
		expect(detectModels(text)).toEqual(expected);
	});

	it('Neuauflagen erben nichts von der alten Nummer', () => {
		expect(detectModels('Tellerlager TD160')).not.toContain('td-160-hd');
		expect(detectModels('Lagerkugel TD124')).not.toContain('td-124-dd');
		expect(detectModels('Haube für TD124DD und 140th Anniversary')).toEqual([
			'td-124-dd',
			'td-124-dd-140th-anniversary'
		]);
		expect(detectModels('TD402/403DD')).toEqual(['td-402-dd', 'td-403-dd']);
	});

	it('nackte Nummer neben eigener MK-Version meint die Urversion', () => {
		expect(detectModels('für die Zarge des TD125/ 125MKII NOS')).toEqual([
			'td-125',
			'td-125-mki',
			'td-125-mkii'
		]);
	});

	it('nachgestellte Version gilt für die ganze Schrägstrich-Liste', () => {
		expect(detectModels('Motor TD145/160/165 MKI 115/230V')).toEqual([
			'td-145',
			'td-145-mki',
			'td-160',
			'td-160-mki',
			'td-165',
			'td-165-mki'
		]);
		expect(detectModels('Transportsicherung TD316/318 (kein MK)')).toEqual([
			'td-316',
			'td-316-mki',
			'td-318',
			'td-318-mki'
		]);
	});

	it('"Ur" bezeichnet die erste Version', () => {
		expect(detectModels('speziell für UR TD170 und UR TD190')).toEqual([
			'td-170',
			'td-170-ur',
			'td-190',
			'td-190-ur'
		]);
	});
});

describe('detectModels: Aufzählungen', () => {
	it('lange Liste mit ausgelassenem Präfix', () => {
		const text =
			'passt für fast alle Modelle. z.B. TD104/ 105/ 110/ 115/ 145/ 2001/ 3001/ Mini/ Ambiance/ Concrete/ ' +
			'TD103A/ 148A/ 158/ Music on Vinyl/ 170/ 190/ 203/ 90x/ 1600/ 1601/ Phonosophie P1, P2, P3/ – 0,8x4x496mm Art:6800574';
		expect(bases(text).sort()).toEqual(
			[
				...['td-104', 'td-105', 'td-110', 'td-115', 'td-145', 'td-2001', 'td-3001', 'mini'],
				...['ambiance', 'concrete', 'td-103a', 'td-148a', 'td-158', 'music-on-vinyl', 'td-170'],
				...['td-190', 'td-203', 'td-903', 'td-905', 'td-907', 'td-1600', 'td-1601'],
				...['phonosophie-p1', 'phonosophie-p2', 'phonosophie-p3']
			].sort()
		);
	});

	it.each([
		['TD320 MKIII/520/521', ['td-320', 'td-520', 'td-521']],
		['TD126MKIII/146/160MKII/166', ['td-126', 'td-146', 'td-160', 'td-166']],
		['TD104, 105 und 110', ['td-104', 'td-105', 'td-110']],
		['Schaltknopf TD90x (Alu)', ['td-903', 'td-905', 'td-907']],
		['TD8xx', ['td-800', 'td-810', 'td-850']],
		['TD550/ TD201x/ TD203x', ['td-550', 'td-2010', 'td-2015', 'td-2030', 'td-2035']],
		['Motorpulley für TD550/ 2030/ 2035/ 8×0 aus Alu', ['td-550', 'td-800', 'td-810', 'td-850', 'td-2030', 'td-2035']],
		['für alle TD14x und 16x', ['td-145', 'td-146', 'td-147', 'td-160', 'td-165', 'td-166']],
		['verwendbar für die 140er und 160er Serie', ['td-145', 'td-146', 'td-147', 'td-160', 'td-165', 'td-166']],
		['original Thorens TD316-321, 520', ['td-316', 'td-318', 'td-320', 'td-321', 'td-520']],
		['Filz Gerätefuss für TD316/ 318/ 320 günstige Ersatzlösung', ['td-316', 'td-318', 'td-320']],
		['TD-160', ['td-160']],
		['TD 160', ['td-160']],
		['Quarzglasteller TD905/903/309/148A Art:1', ['td-148a', 'td-309', 'td-903', 'td-905']],
		['Haube TD2001/3001, Phonosphie No:2+3', ['td-2001', 'td-3001', 'phonosophie-p2', 'phonosophie-p3']],
		['Lift TD126/127 /EMT 938/948/950 12V', ['td-126', 'td-127', 'emt-938', 'emt-948', 'emt-950']]
	])('%s', (text, expected) => {
		expect(bases(text)).toEqual(expected);
	});

	it('Version in der Liste bleibt bei ihrer Nummer', () => {
		const ids = detectModels('TD126MKIII/146/160MKII/166');
		expect(ids).toEqual(expect.arrayContaining(['td-126-mkiii', 'td-160-mkii', 'td-166-mkvi']));
		expect(ids).not.toContain('td-126-mkii');
		expect(ids).not.toContain('td-160-super');
	});
});

describe('detectModels: falsche Freunde', () => {
	it.each([
		'Art:6800574 und 7834355-10',
		'0,8x4x496mm, 430x343x85mm, M23x1',
		'Trafo 110/220V 145.-EUR, 129.- EUR',
		'Tonarmgewicht TP11, 16 MKI+II+III, TP22, TP30',
		'Haube TX45 / TX125',
		'CD-Player TCD 2000, Netzfilter TNF2000, TEP302, PS800, MM001',
		'5Pol mini DIN Stecker',
		'Thorens Gerätefuß 200er Serie',
		'Antiskating Gewicht EMT 929 und 997'
	])('kein Modell in "%s"', (text) => {
		expect(detectModels(text)).toEqual([]);
	});

	it('Preise, Spannungen und Maße setzen eine TD-Liste nicht fort', () => {
		expect(bases('TD160, 145.-EUR')).toEqual(['td-160']);
		expect(bases('TD160/ 110/220V')).toEqual(['td-160']);
		expect(bases('Haube TD126, 520x450mm')).toEqual(['td-126']);
		expect(bases('TD160 mit Arm, 125 Stück')).toEqual(['td-160']);
		expect(bases('TD160/ TP11, 16, 145')).toEqual(['td-160']);
	});
});

describe('detectModels: Verneinung', () => {
	it('schließt ausdrücklich ausgenommene Versionen aus', () => {
		const ids = detectModels(
			'Headshell für Tonarm TP19, TD190/ 190-1/ 235/ 240, TD103A\nNICHT für TD190-2 und 240-2 !!'
		);
		expect(ids).toEqual(expect.arrayContaining(['td-190', 'td-190-1', 'td-235', 'td-240-1']));
		expect(ids).not.toContain('td-190-2');
		expect(ids).not.toContain('td-240-2');
	});

	it('"passt nicht bei"', () => {
		const ids = detectModels('Haube TD126. Passt nicht bei TD126 Spezial mit EMT Arm');
		expect(ids).toEqual(ALL_126.filter((id) => id !== 'td-126-spezial'));
		expect(detectModels('(nicht für TD150)')).toEqual([]);
	});

	it('Einschränkung ist keine Verneinung', () => {
		expect(detectModels('(TD147 nur bei der Version mit Chromscharniere)')).toContain('td-147');
		expect(detectModels('nicht nur für TD127')).toEqual(['td-127']);
	});
});

describe('detectModels: Seitenkontext', () => {
	it('greift nur ohne eigene Modellangabe', () => {
		const context = { categoryId: 'thorens-reference-prestige' };
		expect(detectModels('Filzscheibe D=80mm', context)).toEqual(['prestige', 'reference']);
		expect(detectModels('Encoderscheibe Thorens Prestige', context)).toEqual(['prestige']);
		expect(
			detectModels('Arm Board big without cutout', { categoryId: 'reference-ii-rolf-kelch' })
		).toEqual(['reference-ii']);
	});

	it('Consequence-Seite enthält nur Elektronik', () => {
		expect(
			detectModels('Netztrafo Thorens TDA 2000', { categoryId: 'thorens-consequence-serie' })
		).toEqual([]);
	});

	it('trennt Reference und Reference II', () => {
		expect(detectModels('Motor Reference II or The Reference Double Drive')).toEqual([
			'reference-ii'
		]);
		expect(detectModels('Motorpulley Thorens Reference')).toEqual(['reference']);
	});
});

describe('detectTonearms', () => {
	it.each([
		[
			'(Tonarm TP11, 16 MKI+II+III, TP22, TP30)',
			['TP11', 'TP16 MKI', 'TP16 MKII', 'TP16 MKIII', 'TP22', 'TP30']
		],
		['Liftbank für TP11/ 13A/ 16 /21 /25', ['TP11', 'TP13A', 'TP16', 'TP21', 'TP25']],
		['Thorens TP90/ 90SF/ 90L Art:7890005', ['TP90', 'TP90L', 'TP90SF']],
		['Tonarmboard für TP92 9″', ['TP92']],
		['Headshell TP68 für Tonarm TP16MK IV', ['TP16 MKIV']],
		['Headshell Thorens® TP50 für TP13', ['TP13']],
		['Fingerlift TP62 Headshell', []],
		['Tonarmboard für SME 309/3009', ['SME']],
		['Headshell mit SME Anschluss', []],
		['Vorverstärker TTP2000', []]
	])('%s', (text, expected) => {
		expect(detectTonearms(text)).toEqual(expected);
	});
});

describe('buildModels', () => {
	it('sortiert nach Serie, Nummer, Version und lässt leere Modelle weg', () => {
		const models = buildModels(
			new Map([
				['emt-938', 1],
				['td-2001', 2],
				['td-126-mkiii', 3],
				['td-126', 5],
				['td-104', 1],
				['td-105', 0]
			])
		);
		expect(models.map((m) => m.name)).toEqual([
			'TD 104',
			'TD 126 (alle Versionen)',
			'TD 126 MKIII',
			'TD 2001',
			'EMT 938'
		]);
		expect(models[2]).toMatchObject({ id: 'td-126-mkiii', partCount: 3 });
		expect(models[2].aliases).toEqual(expect.arrayContaining(['TD126MKIII', 'TD126 MK3']));
	});
});
