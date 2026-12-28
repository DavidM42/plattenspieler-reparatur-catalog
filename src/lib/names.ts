/** Englische Anzeigenamen für Modelle, Baureihen und Teilegruppen. Die Daten selbst bleiben deutsch. */
import { getLocale, type Locale } from '#lib/paraglide/runtime.js';

/** Category.id → Name; neue Gruppen des Shops erscheinen bis zur Ergänzung mit deutschem Namen */
const CATEGORIES_EN: Record<string, string> = {
	'thorens-abdeckhauben': 'Dust covers',
	'thorens-antrieb': 'Drive',
	'thorens-elektronik': 'Electronics',
	'thorens-gehaeuse': 'Plinth and housing',
	'thorens-innere-teile': 'Internal parts',
	'thorens-restposten': 'Remaining stock',
	'thorens-tonabnehmer': 'Cartridges',
	'thorens-tonarm': 'Tonearm',
	'thorens-zubehoer': 'Accessories'
};

export function modelName(name: string, locale: Locale = getLocale()): string {
	if (locale === 'de') return name;
	return name.replace('(alle Versionen)', '(all versions)').replace('Ur-Version', 'original version');
}

export function seriesName(series: string, locale: Locale = getLocale()): string {
	if (locale === 'de') return series;
	const text = series
		.replace(' und ', ' and ')
		.replace('Klassiker', 'classics')
		.replace('Sondermodelle', 'Special models');
	// "TD 140er/150er" → "TD 140/150 series"
	return /\der\b/.test(text) ? `${text.replace(/(\d)er\b/g, '$1')} series` : text;
}

export function localModel<T extends { name: string; series?: string }>(
	model: T,
	locale: Locale = getLocale()
): T {
	const local = { ...model, name: modelName(model.name, locale) };
	if (model.series) local.series = seriesName(model.series, locale);
	return local;
}

export function localCategory<T extends { id: string; name: string }>(
	category: T,
	locale: Locale = getLocale()
): T {
	return locale === 'de' ? category : { ...category, name: CATEGORIES_EN[category.id] ?? category.name };
}
