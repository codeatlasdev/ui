// The categorical palette (#2237): a colour per kind of thing (module, channel, product line), next to the brand and the
// status colours. The hues are fixed, so "Pix is teal" holds in every preset; tokens.css carries the colours, solved once
// against the surfaces of every preset (tests/theme/cat-palette.test.ts).

/** One of the eight categorical colours, `--ca-cat-1` to `--ca-cat-8`: blue, orange, violet, teal, pink, cyan, purple, green. */
export type CatTone = `cat-${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

export const CAT_TONES: readonly CatTone[] = [
	"cat-1",
	"cat-2",
	"cat-3",
	"cat-4",
	"cat-5",
	"cat-6",
	"cat-7",
	"cat-8",
];

/**
 * A colour per kind, the same on every screen: the kinds of your app in one list, once.
 *
 * ```ts
 * export const channelTone = catTones(["pix", "card", "boleto"]);
 * channelTone.pix; // "cat-1"
 * ```
 *
 * The order of the list decides the colour, so add new kinds at the end. More than eight start over.
 */
export function catTones<const K extends string>(kinds: readonly K[]): Record<K, CatTone> {
	return Object.fromEntries(
		kinds.map((kind, i) => [kind, CAT_TONES[i % CAT_TONES.length]])
	) as Record<K, CatTone>;
}
