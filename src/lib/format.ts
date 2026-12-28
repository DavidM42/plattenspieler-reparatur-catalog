import { m } from '#lib/paraglide/messages.js';
import { getLocale, type Locale } from '#lib/paraglide/runtime.js';

const formats = (tag: string) => ({
	euro: new Intl.NumberFormat(tag, { style: 'currency', currency: 'EUR' }),
	integer: new Intl.NumberFormat(tag),
	date: new Intl.DateTimeFormat(tag, { dateStyle: 'long', timeZone: 'Europe/Berlin' }),
	dateTime: new Intl.DateTimeFormat(tag, {
		dateStyle: 'long',
		timeStyle: 'short',
		timeZone: 'Europe/Berlin'
	})
});
const FORMATS: Record<Locale, ReturnType<typeof formats>> = {
	de: formats('de-DE'),
	en: formats('en-GB')
};

export const formatPrice = (amount: number) => FORMATS[getLocale()].euro.format(amount);
export const formatCount = (n: number) => FORMATS[getLocale()].integer.format(n);
export const formatDate = (iso: string) => FORMATS[getLocale()].date.format(new Date(iso));
export const formatDateTime = (iso: string) =>
	FORMATS[getLocale()].dateTime.format(new Date(iso));
export const partCount = (n: number) => m.part_count({ n, count: formatCount(n) });
