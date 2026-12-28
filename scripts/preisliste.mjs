// Schreibt aus dem gebauten Katalog eine kompakte Preisliste. Der nächtliche Workflow committet sie bei
// Änderungen: ergibt eine lesbare Preishistorie und hält das Repo aktiv (siehe README).
// Aufruf nach dem Build: node scripts/preisliste.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const { parts } = JSON.parse(readFileSync('build/katalog.json', 'utf8'));
const cell = (value) => (/[;"\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);

const rows = parts
	.map((part) => [
		part.id,
		part.title,
		part.articleNumbers.join(' / '),
		part.prices
			.map(({ amount, label }) => amount.toFixed(2).replace('.', ',') + (label ? ` (${label})` : ''))
			.join(' | '),
		part.availability
	])
	.sort(([a], [b]) => (a < b ? -1 : 1))
	.map((row) => row.map(cell).join(';'));

mkdirSync('daten', { recursive: true });
writeFileSync(
	'daten/preise.csv',
	['id;titel;artikelnummern;preise;verfuegbarkeit', ...rows, ''].join('\n')
);
console.log(`daten/preise.csv: ${rows.length} Teile`);
