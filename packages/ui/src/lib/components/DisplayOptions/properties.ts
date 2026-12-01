/** The card properties a view shows: the keys that are on (a `Set`, a list, or the chips record `{ key: boolean }`). */
export type DisplayProperties =
	| ReadonlySet<string>
	| readonly string[]
	| Readonly<Record<string, boolean>>;

/** `visible(key)` for a card snippet. Without `properties` every key is visible. */
export type PropertyVisible = (key: string) => boolean;

export function propertyVisible(properties: DisplayProperties | undefined): PropertyVisible {
	if (properties === undefined) return () => true;
	if (properties instanceof Set) return (k) => properties.has(k);
	if (Array.isArray(properties)) return (k) => properties.includes(k);
	const rec = properties as Readonly<Record<string, boolean>>;
	return (k) => !!rec[k];
}
