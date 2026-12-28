/** Gemeinsamer Datenvertrag zwischen Indexer (src/lib/server/catalog) und UI. */

export type Availability =
	/** Preis vorhanden, nicht als ausverkauft markiert */
	| 'available'
	/** Quelle nennt einen knappen Restbestand ("letztes Stück", "nur noch 1 Set") */
	| 'last'
	/** AUSVERKAUFT / nicht mehr lieferbar */
	| 'soldout'
	/** weder Preis noch Ausverkauft-Hinweis: anfragen */
	| 'unknown';

export interface Price {
	/** Euro */
	amount: number;
	/** durchgestrichener alter Preis, falls vorhanden */
	original?: number;
	/** Variante, z. B. "ab 2 Stück", "gewinkelt", "pauschal" */
	label?: string;
}

export interface Part {
	/** stabil über Builds: `${categoryId}-${slug des Titels}` (bei Kollision mit Suffix -2, -3 …) */
	id: string;
	title: string;
	/** restlicher Text ohne Titel, Preis und Artikelnummer; '' wenn leer */
	description: string;
	/** Artikelnummern wie auf der Quellseite */
	articleNumbers: string[];
	/** erster Eintrag = Hauptpreis; leer wenn kein Preis genannt */
	prices: Price[];
	availability: Availability;
	/** absolute Bild-URLs auf der Quellseite */
	images: string[];
	categoryId: string;
	/** Model.id aller passenden Plattenspieler; leer = keine Modellangabe */
	modelIds: string[];
	/** Model.id der Plattenspieler, zu denen das Teil nur über seinen Tonarm passt; nie auch in modelIds */
	tonearmModelIds: string[];
	/** Tonarm-Bezeichnungen, z. B. "TP16 MKIII", "TP90" */
	tonearms: string[];
	/** Link zur Quellseite inkl. Text-Fragment (#:~:text=…), springt direkt zum Teil */
	sourceUrl: string;
}

export interface Category {
	/** Slug der Quellseite, z. B. "thorens-antrieb" */
	id: string;
	/** bereinigter Name, z. B. "Antrieb" */
	name: string;
	sourceUrl: string;
	/** ISO-Datum der letzten Änderung auf der Quellseite */
	modified: string;
	partCount: number;
}

export interface Model {
	/** URL-Slug, z. B. "td-126-mkiii" */
	id: string;
	/** Anzeigename, z. B. "TD 126 MKIII" */
	name: string;
	/** Baureihe für die Gruppierung in der Auswahl, z. B. "TD 120er" */
	series: string;
	/** Schreibweisen für die Suche, z. B. ["TD126MKIII", "TD126 MK3"] */
	aliases: string[];
	/** belegte Serienarme, z. B. ["TP20"]; leer = unbekannt oder ohne Arm ausgeliefert */
	tonearms: string[];
	partCount: number;
}

export interface Catalog {
	/** ISO-Zeitpunkt der Indizierung */
	generatedAt: string;
	sourceUrl: string;
	categories: Category[];
	/** nur Modelle mit mindestens einem Teil, sinnvoll sortiert (Serie, dann numerisch) */
	models: Model[];
	parts: Part[];
}
