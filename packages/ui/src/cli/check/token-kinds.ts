// What kind of value a `--ca-*` token holds, and which kinds a CSS property takes (#2230): `--ca-text-caption` is a
// `font` shorthand, so `color: var(--ca-text-caption)` is invalid at computed time and the browser says nothing.

/** The kinds `tokens.json` gives (`kind`); a keyword or a ratio has none. */
export type TokenKind =
	| "color"
	| "length"
	| "font"
	| "font-family"
	| "number"
	| "shadow"
	| "filter"
	| "duration"
	| "easing"
	| "image";

/** First match wins. A property that is not here takes anything, as far as the check knows. */
const ACCEPTS: readonly (readonly [RegExp, readonly TokenKind[]])[] = [
	[/^(?:[a-z-]+-)?color$|^(?:fill|stroke)$/, ["color"]],
	[/^background$/, ["color", "image", "length"]],
	[/^(?:background|mask)-image$/, ["image"]],
	[/^(?:border|outline)[a-z-]*-(?:width|offset|radius)$/, ["length"]],
	[
		/^(?:border|outline|column-rule)(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?$/,
		["color", "length"],
	],
	[/^font$/, ["font", "font-family", "length", "number"]],
	[/^font-family$/, ["font-family"]],
	[/^font-weight$|^opacity$|^z-index$/, ["number"]],
	[/^line-height$/, ["length", "number"]],
	[/^(?:font-size|letter-spacing|top|right|bottom|left|(?:row-|column-)?gap)$/, ["length"]],
	[/^(?:padding|margin|inset)(?:-[a-z-]+)?$/, ["length"]],
	[/^(?:min-|max-)?(?:width|height|inline-size|block-size)$/, ["length"]],
	[/^(?:box|text)-shadow$/, ["shadow", "length", "color"]],
	[/^(?:-webkit-)?(?:backdrop-)?filter$/, ["filter"]],
	[/^(?:transition|animation)-(?:duration|delay)$/, ["duration"]],
	[/^(?:transition|animation)-timing-function$/, ["easing"]],
	[/^(?:transition|animation)$/, ["duration", "easing", "number"]],
];

/** A CSS declaration, a `style` attribute, an object key, or Svelte's `style:color=`, up to the `var()` it reads. */
const DECLARATION = /(?:(?:^|[;{}"'`\s])([a-z-]+)\s*:|style:([a-z-]+)\s*=)\s*["'`{]*([^;{}"'`:]*)$/;

/**
 * The property the `var()` at `offset` is in, the kinds it takes, and whether the token stands in the value itself:
 * inside `calc()` or `color-mix()` it is an operand, which another kind may be.
 */
export function useAt(code: string, offset: number) {
	const m = DECLARATION.exec(code.slice(Math.max(0, offset - 300), offset));
	const property = m?.[1] ?? m?.[2];
	const accepts = property && ACCEPTS.find(([re]) => re.test(property))?.[1];
	if (!m || !property || !accepts) return undefined;
	const depth = m[3].split("(").length - m[3].split(")").length;
	return { property, accepts, direct: depth === 0 };
}
