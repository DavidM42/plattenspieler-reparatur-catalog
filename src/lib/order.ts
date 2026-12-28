/** Kosten und Text der Merkliste. Regeln: https://plattenspieler-reparatur.de/wie-bestellen/ */
import type { Part, Price } from '#lib/types.ts';

export const SMALL_ORDER_LIMIT = 25;
export const SMALL_ORDER_FEE = 5;
/** Mindestpreis; je nach Paketgröße mehr */
export const SHIPPING_FROM = 7.95;
/** kleine Hauben laut Seite "Abdeckhaube", große kosten 17,90 € */
export const SHIPPING_COVER_FROM = 11.5;
export const FREE_SHIPPING_LIMIT = 250;

/** Kopie der Angaben, damit die Liste ohne Katalog lesbar bleibt */
export type NotedPart = Pick<
	Part,
	'id' | 'title' | 'articleNumbers' | 'prices' | 'availability' | 'categoryId' | 'sourceUrl'
>;

export interface NotedItem {
	part: NotedPart;
	/** Index in part.prices */
	variant: number;
	quantity: number;
	/** beim letzten Abgleich nicht mehr im Verzeichnis */
	missing?: boolean;
}

export const priceOf = (item: NotedItem): Price | undefined => item.part.prices[item.variant];
export const isOrderable = (item: NotedItem) =>
	!item.missing && item.part.availability !== 'soldout';

/** null = kein Preis genannt oder nicht bestellbar */
export function lineTotal(item: NotedItem): number | null {
	const price = priceOf(item);
	return price && isOrderable(item) ? cents(price.amount * item.quantity) : null;
}

const cents = (amount: number) => Math.round(amount * 100) / 100;

const COVER = /haube\b/i;
/** zählen laut Shop nicht für den kostenlosen Versand */
const NO_FREE_SHIPPING = /(?:hauben?|zargen?|nadeln?|vorverstärker|netzteile?)(?![\p{L}])/iu;

export interface Summary {
	goods: number;
	/** 0, wenn der Mindestbestellwert erreicht ist */
	fee: number;
	/** 0 = versandkostenfrei */
	shippingFrom: number;
	totalFrom: number;
	/** bestellbare Artikel ohne Preisangabe */
	unpriced: number;
	/** ausverkauft oder nicht mehr im Verzeichnis, nicht mitgerechnet */
	unavailable: number;
	/** Grenze erreicht, aber wegen Haube, Netzteil usw. trotzdem Versandkosten */
	excludedFromFreeShipping: boolean;
}

export function summarize(items: NotedItem[]): Summary {
	const orderable = items.filter(isOrderable);
	const goods = cents(orderable.reduce((sum, item) => sum + (lineTotal(item) ?? 0), 0));
	const unpriced = orderable.filter((item) => !priceOf(item)).length;
	const excluded = orderable.some((item) => NO_FREE_SHIPPING.test(item.part.title));
	const reached = goods >= FREE_SHIPPING_LIMIT;

	const fee = goods > 0 && goods < SMALL_ORDER_LIMIT ? SMALL_ORDER_FEE : 0;
	const hasCover = orderable.some((item) => COVER.test(item.part.title));
	const shippingFrom =
		!orderable.length || (reached && !excluded) ? 0 : hasCover ? SHIPPING_COVER_FROM : SHIPPING_FROM;

	return {
		goods,
		fee,
		shippingFrom,
		totalFrom: cents(goods + fee + shippingFrom),
		unpriced,
		unavailable: items.length - orderable.length,
		excludedFromFreeShipping: reached && excluded
	};
}

/**
 * Stichpunktliste für die Anfrage per E-Mail. Bewusst ohne Preise und Summen: Die stehen nur auf der
 * Merkliste, abgerechnet wird mit der Rechnung des Anbieters.
 */
export function toText(items: NotedItem[], categoryNames: Map<string, string>): string {
	return items
		.map((item) => {
			const { part, quantity } = item;
			const details = [
				part.articleNumbers.length
					? `Art. ${part.articleNumbers.join(' / ')}`
					: // ohne Artikelnummer hilft dem Shop die Seite, auf der das Teil steht
						`Seite „${categoryNames.get(part.categoryId) ?? part.categoryId}“`
			];
			const variant = priceOf(item)?.label;
			if (variant) details.push(variant);
			if (item.missing) details.push('nicht mehr im Verzeichnis');
			else if (part.availability === 'soldout') details.push('ausverkauft');
			return `- ${quantity} x ${part.title} (${details.join(', ')})`;
		})
		.join('\n');
}
