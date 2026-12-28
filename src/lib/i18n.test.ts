import { describe, expect, it } from 'vitest';
import de from '../../messages/de.json' with { type: 'json' };
import en from '../../messages/en.json' with { type: 'json' };
import { localCategory, modelName, seriesName } from '#lib/names.ts';

const placeholders = (value: unknown) =>
	[...new Set(JSON.stringify(value).match(/\{\w+\}|\[(?=[^\]"]+\])/g))].sort();

describe('Übersetzungen', () => {
	it('haben in beiden Sprachen dieselben Schlüssel, Platzhalter und Links', () => {
		expect(Object.keys(en)).toEqual(Object.keys(de));
		for (const key of Object.keys(de) as (keyof typeof de)[])
			expect(placeholders(en[key]), key).toEqual(placeholders(de[key]));
	});
});

describe('Anzeigenamen', () => {
	it.each([
		['TD 101–135, 184, 224 (Klassiker)', 'TD 101–135, 184, 224 (classics)'],
		['TD 140er/150er/160er', 'TD 140/150/160 series'],
		['TD 170–240 und 101 A–158', 'TD 170–240 and 101 A–158'],
		['TD 104–115', 'TD 104–115']
	])('%s', (german, english) => {
		expect(seriesName(german, 'en')).toBe(english);
		expect(seriesName(german, 'de')).toBe(german);
	});

	it('übersetzt Versionszusätze und Teilegruppen', () => {
		expect(modelName('TD 160 (alle Versionen)', 'en')).toBe('TD 160 (all versions)');
		expect(modelName('TD 170 Ur-Version', 'en')).toBe('TD 170 original version');
		expect(localCategory({ id: 'thorens-antrieb', name: 'Antrieb' }, 'en').name).toBe('Drive');
		expect(localCategory({ id: 'neu', name: 'Neue Gruppe' }, 'en').name).toBe('Neue Gruppe');
	});
});
