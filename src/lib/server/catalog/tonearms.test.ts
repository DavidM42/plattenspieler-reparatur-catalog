import { expect, it } from 'vitest';
import { detectTonearms } from './models.ts';
import { modelsViaTonearm, tonearmsOfModel } from './tonearms.ts';

const via = (tonearms: string[], modelIds: string[] = [], categoryId = 'thorens-tonarm') =>
	modelsViaTonearm({ tonearms, modelIds, categoryId });

it('TP20-Teile gehören zum TD 180', () => {
	expect(via(['TP20'])).toEqual(['td-180']);
	expect(tonearmsOfModel('td-180')).toEqual(['TP20']);
});
it('ergänzt die Basis "(alle Versionen)", aber keine fremden Versionen', () => {
	expect(via(['TP16 MKIV'])).toEqual(['td-320', 'td-320-mki']);
});
it('TP16 ohne Version umfasst alle TP16-Geräte, aber nicht TP16L', () => {
	const all = via(['TP16']);
	expect(all).toEqual(expect.arrayContaining(['td-160-mki', 'td-126-mkiii', 'td-125-mkii']));
	expect(all).not.toContain('td-524');
});
it('genauere Angabe im Text hat Vorrang', () => {
	expect(via(['TP28 SQ'], ['td-166', 'td-166-mkv'])).toEqual([]);
});
it('ergänzt Arme, zu denen der genannte Plattenspieler nicht gehört', () => {
	// "Klemmstück für TP92/TP90A/TP82/TD148A"
	const ids = via(['TP82', 'TP92'], ['td-148a']);
	expect(ids).toEqual(expect.arrayContaining(['td-203', 'td-309']));
	expect(ids).not.toContain('td-148a');
});
it('Tonarmboards mit Modellangabe bleiben beim Plattenspieler', () => {
	expect(via(['TP90L'], ['td-160'], 'thorens-subchassis')).toEqual([]);
});
it('Fremdarme werden nicht zugeordnet', () => {
	expect(via(['SME', 'Rega RB', 'Koshin GST-801'])).toEqual([]);
});
it('trennt TP28 mit runder und eckiger Basis', () => {
	expect(detectTonearms('Tonarmlager Thorens TP28 RB (round Base)')).toEqual(['TP28 RB']);
	expect(detectTonearms('Schaltblende TP28 (runde Basis)')).toEqual(['TP28 RB']);
	expect(detectTonearms('Schaltblende TP28/3 Arm')).toEqual(['TP28 SQ']);
	expect(detectTonearms('Gegengewicht TP11/21/28/35')).toEqual(['TP11', 'TP21', 'TP28', 'TP35']);
	expect(via(['TP28 RB'])).not.toContain('td-166-mkv');
	expect(via(['TP28'])).toEqual(expect.arrayContaining(['td-166-mkv', 'td-280-mki']));
});
