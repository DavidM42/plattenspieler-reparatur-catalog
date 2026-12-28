import { resolve } from '$app/paths';
import { baseLocale, getLocale } from '#lib/paraglide/runtime.js';

/** interner Link in der aktuellen Sprache, "/merkliste" → "/en/merkliste" */
export function href(path: `/${string}`): string {
	const locale = getLocale();
	return resolve((locale === baseLocale ? path : `/${locale}${path}`) as '/');
}
