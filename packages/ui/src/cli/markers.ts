/**
 * `ca-ui-workaround` markers, the one parser `lint` and `workarounds` share. A numbered marker names the issue
 * behind a workaround (`ca-ui-workaround(#123): reason`; any separator after `(#123)`, or none); a pending one is
 * written before the issue exists (`ca-ui-workaround(pending: reason)` or `(pending): reason`, `pendente` too,
 * #1081). Anything else after `ca-ui-workaround(` is a near miss: it excuses nothing and is reported with its
 * rewrite (#1854).
 */

/** A marker that excuses the line it is on or the line below. */
export const WORKAROUND_MARKER =
	/ca-ui-workaround\((?:#\d+(?:[ \t]*,[ \t]*#\d+)*\)|(?:pending|pendente)[:)])/;

export interface Marker {
	line: number;
	/** `null` for a pending marker: the issue is not open yet. */
	issue: number | null;
	reason: string;
}

/** A near-miss marker and the exact text to write instead. */
export interface MalformedMarker {
	line: number;
	fix: string;
}

/** One issue or several (`(#1, #2)`, #2835): each is tracked. */
const NUMBERED = /ca-ui-workaround\((#\d+(?:[ \t]*,[ \t]*#\d+)*)\)[ \t]*(?:[:—–-][ \t]*)?(.*)$/;
/** `ca-ui-workaround(pending): reason`, the shape of the numbered marker. */
const PENDING_AFTER = /ca-ui-workaround\((?:pending|pendente)\)[ \t]*:?[ \t]*(.*)$/;
/** `ca-ui-workaround(pending: reason)`: the reason runs to the `)` that closes the marker (#2233). */
const PENDING_IN = /ca-ui-workaround\((?:pending|pendente):[ \t]*(.*\).*)$/;
const ANY = /ca-ui-workaround\((.*)$/;
/** What a near miss holds: the issue numbers (`#n` or bare), a separator, the reason, then the closers. */
const NEAR =
	/^[ \t]*((?:#?\d+(?:[ \t]*(?:,|&|\+|and)[ \t]*(?=#?\d))?)+)?[ \t]*[,;:)—–-]?[ \t]*(.*?)[ \t]*\)?[ \t]*$/;

/** A reason without the comment closer (`*\/`, `-->`) of the line it ends. */
const reason = (s: string) => s.replace(/[ \t]*(?:\*\/|-->)[ \t]*$/, "").trim();

/** The text up to the parenthesis that closes the marker, and what follows a slug: `my-slug): why (x)` is `my-slug: why (x)`. */
function pendingReason(rest: string): string {
	let depth = 1;
	const end = [...rest].findIndex((c) => (depth += c === "(" ? 1 : c === ")" ? -1 : 0) === 0);
	if (end < 0) return rest.slice(0, rest.lastIndexOf(")"));
	const after = rest.slice(end + 1).match(/^[ \t]*:[ \t]*(\S.*)$/)?.[1];
	return after ? `${rest.slice(0, end)}: ${after}` : rest.slice(0, end);
}

function parse(text: string, line: number): (Marker | MalformedMarker)[] {
	const n = text.match(NUMBERED);
	if (n) return n[1].match(/\d+/g)!.map((i) => ({ line, issue: Number(i), reason: reason(n[2]) }));
	const p = text.match(PENDING_AFTER);
	if (p) return [{ line, issue: null, reason: reason(p[1]) }];
	const inside = text.match(PENDING_IN);
	if (inside) return [{ line, issue: null, reason: reason(pendingReason(inside[1])) }];
	const any = text.match(ANY);
	if (!any) return [];
	const rest = reason(any[1]);
	const [, numbers, why = ""] = rest.match(NEAR) ?? [];
	const issues = numbers?.match(/\d+/g);
	// `(slug): why` closes the marker early: join both sides, or the rewrite has a stray `)`.
	const fix = issues
		? `ca-ui-workaround(${issues.map((i) => `#${i}`).join(", ")}): ${why}`
		: `ca-ui-workaround(pending: ${why.includes(")") ? pendingReason(rest) : why})`;
	return [{ line, fix }];
}

const scan = (src: string) => src.split("\n").flatMap((text, i) => parse(text, i + 1));

/** The numbered and pending markers of a source, in line order. */
export const findMarkers = (src: string): Marker[] =>
	scan(src).filter((m): m is Marker => "issue" in m);

/** The near-miss markers of a source: written as a marker, read as none. */
export const malformedMarkers = (src: string): MalformedMarker[] =>
	scan(src).filter((m): m is MalformedMarker => "fix" in m);
