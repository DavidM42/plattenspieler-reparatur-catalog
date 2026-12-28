/** Merkliste im Browser (localStorage). Auf dem Server immer leer. */
import type { NotedItem, NotedPart } from '#lib/order.ts';
import { m } from '#lib/paraglide/messages.js';
import type { Part } from '#lib/types.ts';

const KEY = 'merkliste-v1';
export const MAX_QUANTITY = 99;

const clamp = (n: number) => Math.min(MAX_QUANTITY, Math.max(1, Math.round(n) || 1));

function snapshot(part: Part): NotedPart {
	const { id, title, articleNumbers, prices, availability, categoryId, sourceUrl } = part;
	return { id, title, articleNumbers, prices, availability, categoryId, sourceUrl };
}

function isItem(value: unknown): value is NotedItem {
	const item = value as NotedItem | null;
	return (
		typeof item?.part?.id === 'string' &&
		typeof item.part.title === 'string' &&
		typeof item.part.sourceUrl === 'string' &&
		item.part.sourceUrl.startsWith('https://') &&
		Array.isArray(item.part.prices) &&
		Array.isArray(item.part.articleNumbers) &&
		Number.isInteger(item.variant) &&
		Number.isInteger(item.quantity)
	);
}

function read(): NotedItem[] {
	try {
		const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		return Array.isArray(stored)
			? stored.filter(isItem).map((item) => ({ ...item, quantity: clamp(item.quantity) }))
			: [];
	} catch {
		return [];
	}
}

class Wishlist {
	items = $state.raw<NotedItem[]>([]);
	/** erst nach dem Lesen im Browser wahr, vorher ist "leer" keine Aussage */
	ready = $state(false);
	/** Ansage für Screenreader */
	message = $state('');
	/** Stand vor dem letzten Entfernen */
	undoable = $state.raw<{ label: string; items: NotedItem[] } | undefined>();

	count = $derived(this.items.reduce((sum, item) => sum + item.quantity, 0));

	/** im Layout beim Start aufrufen; hält mehrere Tabs gleich */
	connect(): () => void {
		this.items = read();
		this.ready = true;
		const sync = (event: StorageEvent) => {
			if (event.key === KEY || event.key === null) {
				this.items = read();
				this.undoable = undefined;
			}
		};
		addEventListener('storage', sync);
		return () => removeEventListener('storage', sync);
	}

	#save(items: NotedItem[], message = '') {
		this.items = items;
		this.message = message;
		try {
			localStorage.setItem(KEY, JSON.stringify(items));
		} catch {
			// privater Modus oder voller Speicher: Liste gilt dann nur für diesen Besuch
		}
	}

	entries(partId: string): NotedItem[] {
		return this.items.filter((item) => item.part.id === partId);
	}

	/** nimmt die erste noch nicht gemerkte Ausführung */
	add(part: Part | NotedPart) {
		const used = new Set(this.entries(part.id).map((item) => item.variant));
		const free = Array.from({ length: Math.max(1, part.prices.length) }, (_, i) => i).find(
			(i) => !used.has(i)
		);
		if (free === undefined) return;
		const item: NotedItem = { part: snapshot(part as Part), variant: free, quantity: 1 };
		// weitere Ausführungen direkt unter die vorhandene
		const last = this.items.findLastIndex((other) => other.part.id === part.id);
		const at = last < 0 ? this.items.length : last + 1;
		this.undoable = undefined;
		this.#save(this.items.toSpliced(at, 0, item), m.said_added({ part: part.title }));
	}

	setQuantity(item: NotedItem, quantity: number) {
		const next = clamp(quantity);
		this.#save(
			this.items.map((other) => (other === item ? { ...other, quantity: next } : other)),
			m.said_quantity({ n: next })
		);
	}

	setVariant(item: NotedItem, variant: number) {
		this.#save(this.items.map((other) => (other === item ? { ...other, variant } : other)));
	}

	remove(item: NotedItem) {
		const label = m.said_removed({ part: item.part.title });
		this.undoable = { label, items: this.items };
		this.#save(
			this.items.filter((other) => other !== item),
			label
		);
	}

	clear() {
		const label = m.said_cleared();
		this.undoable = { label, items: this.items };
		this.#save([], label);
	}

	undo() {
		if (!this.undoable) return;
		this.#save(this.undoable.items, m.said_restored());
		this.undoable = undefined;
	}

	/** Preise und Verfügbarkeit mit dem aktuellen Verzeichnis abgleichen */
	refresh(parts: Part[]) {
		if (!this.items.length) return;
		const byId = new Map(parts.map((part) => [part.id, part]));
		const items = this.items.map((item): NotedItem => {
			const part = byId.get(item.part.id);
			if (!part) return { ...item, missing: true };
			// Ausführungen am Namen wiedererkennen, die Reihenfolge kann sich ändern
			const label = item.part.prices[item.variant]?.label;
			const same = part.prices.findIndex((price) => price.label === label);
			const variant = same >= 0 ? same : Math.min(item.variant, Math.max(0, part.prices.length - 1));
			return { part: snapshot(part), variant, quantity: item.quantity };
		});
		if (JSON.stringify(items) !== JSON.stringify(this.items)) this.#save(items);
	}
}

export const wishlist = new Wishlist();
