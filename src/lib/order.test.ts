import { describe, expect, it } from 'vitest';
import { summarize, toText, type NotedItem } from './order.ts';

const item = (title: string, amount: number | null, over: Partial<NotedItem['part']> = {}, quantity = 1): NotedItem => ({
	part: {
		id: title, title, articleNumbers: [], prices: amount === null ? [] : [{ amount }],
		availability: 'available', categoryId: 'thorens-antrieb', sourceUrl: 'https://example.org/', ...over
	},
	variant: 0,
	quantity
});

describe('summarize', () => {
	it('rechnet unter 25 € Zuschlag und Versand dazu', () => {
		expect(summarize([item('Riemen', 9.5, {}, 2)])).toMatchObject({
			goods: 19, fee: 5, shippingFrom: 7.95, totalFrom: 31.95
		});
	});
	it('lässt den Zuschlag ab genau 25 € weg', () => {
		expect(summarize([item('Riemen', 25)])).toMatchObject({ fee: 0, totalFrom: 32.95 });
	});
	it('rechnet ab 250 € versandkostenfrei', () => {
		expect(summarize([item('Motor', 125, {}, 2)])).toMatchObject({ shippingFrom: 0, totalFrom: 250 });
	});
	it.each(['Netzteil NT550', 'Ersatznadel TAS-257', 'Zarge TD160', 'Phono Vorverstärker'])(
		'%s hebt den kostenlosen Versand auf', (title) => {
			expect(summarize([item(title, 300)])).toMatchObject({ shippingFrom: 7.95, excludedFromFreeShipping: true });
		}
	);
	it('Hauben kosten mehr Versand, Schrauben und Scharniere nicht', () => {
		expect(summarize([item('TX45 Staubschutzhaube', 129)]).shippingFrom).toBe(11.5);
		expect(summarize([item('Haubenscharnier Schraube', 59)]).shippingFrom).toBe(7.95);
	});
	it('zählt Ausverkauftes und Verschwundenes nicht mit, Preislose gesondert', () => {
		const gone = { ...item('Weg', 50), missing: true };
		expect(summarize([item('A', 30), item('B', 99, { availability: 'soldout' }), gone, item('C', null)])).toMatchObject({
			goods: 30, unavailable: 2, unpriced: 1
		});
	});
	it('vermeidet Rundungsfehler', () => {
		expect(summarize([item('A', 0.1, {}, 3), item('B', 17.5, {}, 3)]).goods).toBe(52.8);
	});
	it('leere Liste kostet nichts', () => {
		expect(summarize([])).toMatchObject({ goods: 0, fee: 0, shippingFrom: 0, totalFrom: 0 });
	});
});

it('toText nennt nur die Artikel, keine Preise', () => {
	const spacer = item('Spacer', 9, { prices: [{ amount: 9, label: '3mm' }, { amount: 9, label: '6mm' }] });
	const text = toText(
		[
			item('Antriebsriemen', 7, { articleNumbers: ['6800574'] }, 2),
			item('Netzkabel', null),
			{ ...spacer, variant: 1 },
			item('Haube', 79, { availability: 'soldout' })
		],
		new Map([['thorens-antrieb', 'Antrieb']])
	);
	expect(text).toBe(
		`- 2 x Antriebsriemen (Art. 6800574)
- 1 x Netzkabel (Seite „Antrieb“)
- 1 x Spacer (Seite „Antrieb“, 6mm)
- 1 x Haube (Seite „Antrieb“, ausverkauft)`
	);
});
