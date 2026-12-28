/**
 * Englische Suchwörter → deutsche Wortteile, wie sie nach `fold` in den Texten des Anbieters stehen
 * ("fuss", "gehaeuse"). Das englische Wort selbst wird immer mitgesucht, einfache Mehrzahl mit -s auch.
 */
const WORDS: Record<string, string> = {
	accessory: 'zubehoer', accessories: 'zubehoer', antiskate: 'antiskating|antiscating',
	antiskating: 'antiscating', armboard: 'tonarmboard', armrest: 'tonarmstuetze',
	badge: 'schriftzug|emblem', bearing: 'lager', belt: 'riemen', black: 'schwarz', board: 'brett|platine',
	bolt: 'schraube|bolzen', bulb: 'lampe', button: 'taster|knopf|knoepfe', cable: 'kabel',
	cap: 'kappe', capacitor: 'kondensator', cartridge: 'tonabnehmer', chassis: 'subchassis',
	clutch: 'kupplung', counterweight: 'gegengewicht', cover: 'haube|abdeck|deckel', drive: 'antrieb',
	dust: 'staub|haube', electronics: 'elektronik', feet: 'fuss|fuesse', felt: 'filz', foot: 'fuss|fuesse',
	glass: 'glas', gold: 'vergoldet', grease: 'fett', hinge: 'scharnier', housing: 'gehaeuse',
	knob: 'knopf|knoepfe', lamp: 'lampe', lead: 'kabel', left: 'links|linke', lever: 'hebel', lid: 'haube|deckel',
	lifter: 'lift', logo: 'schriftzug|emblem', manual: 'anleitung', mat: 'matte', mirror: 'spiegel',
	needle: 'nadel', nut: 'mutter', oil: 'oel', pcb: 'platine', phono: 'phono', plate: 'platte',
	platter: 'teller', plinth: 'zarge', plug: 'stecker', power: 'netz|strom', preamp: 'vorverstaerker|phonostufe',
	rest: 'stuetze', right: 'rechts|rechte', ring: 'ring', rubber: 'gummi', screw: 'schraube',
	shaft: 'achse|welle', silver: 'silber', socket: 'buchse', speed: 'drehzahl', spindle: 'achse|welle', spring: 'feder',
	strobe: 'stroboskop', stylus: 'nadel', styli: 'nadel', supply: 'netzteil|trafo', suspension: 'federung|subchassis',
	switch: 'schalter|taster', tonearm: 'tonarm', tone: 'tonarm', transformer: 'trafo', tube: 'rohr',
	used: 'gebraucht', washer: 'scheibe', weight: 'gewicht', wheel: 'rad', white: 'weiss', wire: 'draht|kabel',
	without: 'ohne', wood: 'holz'
};

/** das Wort selbst und seine deutschen Entsprechungen */
export function alternatives(word: string): string[] {
	const german = Object.hasOwn(WORDS, word)
		? WORDS[word]
		: word.endsWith('s') && Object.hasOwn(WORDS, word.slice(0, -1))
			? WORDS[word.slice(0, -1)]
			: undefined;
	return german ? [word, ...german.split('|')] : [word];
}
