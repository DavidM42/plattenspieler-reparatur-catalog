import { expandModels } from './models.ts';

/**
 * Tonarm → Plattenspieler, auf denen er ab Werk saß. "*" = alle Versionen des Modells.
 *
 * Nur belegte Paare. Ohne Kommentar: Der Shop nennt die Kombination selbst (z. B. "TP20 … verbaut auf
 * TD180"). Lücken sind Absicht: Ein fehlendes Teil lässt sich über den Tonarm finden, ein falsch
 * zugeordnetes wird womöglich bestellt. Nicht belegt sind z. B. TD 126 MKI/MKIV, TD 146 MKII–MKV, TD 160 S MKIV,
 * TD 535. Fremdarme (SME, Rega, Koshin) und Modelle ohne Serienarm (TD 226, TD 127, TD 321) fehlen ebenfalls.
 */
const FITTED: Record<string, string[]> = {
	// TP11/TP16 beim Shop nur gemeinsam für "TD125/160/145/165/166"; Aufteilung nach audiokarma.org
	'TP11 MKI': ['td-165-mki', 'td-166-mki'],
	// MKII/MKIII: Anleitung TD 146/TD 166 MKII und audiokarma.org
	'TP11 MKII': ['td-166-mkii'],
	'TP11 MKIII': ['td-166-mkii'],
	TP13: ['td-150*'],
	TP13A: ['td-150*'],
	// TD 135: Angebote für TD 135 MKII mit TP14
	TP14: ['td-124-mki', 'td-124-mkii', 'td-135'],
	// TD 125 MKII: auralhifi.com
	'TP16 MKI': ['td-125-mkii', 'td-145-mki', 'td-160-mki'],
	// TD 126: audiogon.com, TD 145: audiokarma.org (Armrohr TP62), TD 160: hifi-wiki.com
	'TP16 MKII': ['td-126-mkii', 'td-145-mkii', 'td-160-mkii'],
	// TD 147: petervis.com, TD 160 MKII: hifi-wiki.com
	'TP16 MKIII': [
		'td-126-mkii', 'td-126-mkiii', 'td-126-centennial', 'td-147*', 'td-160-mkii', 'td-320-mki'
	],
	'TP16 MKIV': ['td-320-mki'],
	TP16L: ['td-520*', 'td-524'],
	TP19: ['td-103a', 'td-190-ur', 'td-190-1', 'td-235', 'td-240-1'],
	'TP19-1': ['td-190-2', 'td-240-2'],
	'TP19-2': ['td-103a'],
	TP20: ['td-180'],
	// TD 316 = TD 318 ohne Endabschaltung: hifi-wiki.com
	TP21: ['td-316-mki', 'td-318-mki', 'td-320-mki'],
	TP22: ['td-104*', 'td-105*'],
	// radiomuseum.org
	TP25: ['td-125-mki'],
	'TP28 SQ': ['td-166-mkv'],
	'TP28 RB': ['td-280-mki', 'td-280-mkii', 'td-316-mkii', 'td-318-mkii'],
	TP29: ['td-738'],
	TP30: ['td-110*', 'td-115*'],
	TP35: ['td-280-mkiv'],
	TP40: ['td-290*', 'td-295*'],
	TP41: ['td-295-mkiii', 'td-295-mkiv'],
	TP42: ['td-700'],
	TP50: ['td-146-mkvi', 'td-318-mkiii', 'td-2001'],
	TP71: ['td-201', 'td-202'],
	TP72: ['td-402-dd'],
	TP82: ['td-203', 'td-309-s'],
	// TD 320 MKII/MKIII: hifi-wiki.com
	TP90: ['td-160-s-mkv', 'td-320-mkii', 'td-320-mkiii', 'td-325', 'td-520*', 'td-2001'],
	TP90A: ['td-206', 'td-209'],
	TP90L: ['td-520*'],
	TP90SF: ['td-2001-bc', 'td-3001'],
	TP92: ['td-309', 'td-350', 'td-550', 'td-903', 'td-905', 'td-907', 'td-1600', 'td-1601'],
	TP95A: ['td-148a'],
	TP97: ['prestige', 'td-226'],
	TP124: ['td-124-dd'],
	TP150: ['td-403-dd', 'td-1500'],
	// TD 404 DD: stereophile.com
	TP160: ['td-404-dd', 'td-1600-mkii', 'td-1601', 'reference-ii', 'new-reference'],
	// Thorens-Datenblatt 2008
	TP250: ['td-2010'],
	TP300: ['td-2030'],
	'EMT 929': ['emt-928', 'emt-930', 'emt-938', 'emt-948', 'emt-950', 'td-126-spezial', 'reference'],
	// stereophile.com
	'EMT 997': ['emt-928']
};

const allVersions = (arm: string) =>
	Object.keys(FITTED)
		.filter((name) => name.startsWith(`${arm} `))
		.flatMap((name) => FITTED[name]);

/** "TP16" oder "TP28" ohne Version meint alle Versionen */
const BY_ARM = new Map<string, Set<string>>(
	Object.entries({
		...FITTED,
		TP11: allVersions('TP11'),
		TP16: allVersions('TP16'),
		TP28: allVersions('TP28')
	}).map(([arm, specs]) => [arm, new Set(expandModels(specs))])
);

/** Serienarme eines Plattenspielers, für die Anzeige auf der Modellseite */
export function tonearmsOfModel(modelId: string): string[] {
	return Object.keys(FITTED).filter((arm) => BY_ARM.get(arm)!.has(modelId));
}

/**
 * Plattenspieler, zu denen ein Teil nur über seinen Tonarm passt (ohne die direkt genannten).
 *
 * Nennt der Text zum Tonarm schon einen passenden Plattenspieler ("TP28 SQ auf TD166 MKV"), ist das die
 * genauere Angabe und bleibt unverändert. Teile anderer Gruppen mit Modellangabe ("Tonarmboard TD520 für
 * TP90") gehören zum Plattenspieler, nicht zum Arm.
 */
export function modelsViaTonearm(part: {
	tonearms: string[];
	modelIds: string[];
	categoryId: string;
}): string[] {
	const direct = new Set(part.modelIds);
	if (direct.size && part.categoryId !== 'thorens-tonarm') return [];

	const found = new Set<string>();
	for (const arm of part.tonearms) {
		const fitted = BY_ARM.get(arm);
		if (!fitted || [...fitted].some((id) => direct.has(id))) continue;
		for (const id of fitted) if (!direct.has(id)) found.add(id);
	}
	return expandModels([...found]).filter((id) => !direct.has(id));
}
