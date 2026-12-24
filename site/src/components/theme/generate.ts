// ─── Prompt → theme ──────────────────────────────────────────────────────────
// A deterministic keyword mapper, not a model: words in the text pick a direction and fire knobs, nothing is sent
// anywhere and the same text always gives the same theme. Pure and DOM-free (unit-testable).

import { compose, type Direction, DIRECTIONS, directionOf } from "./directions";
import { COLOR_ALIASES, COLORS, RULES } from "./prompt-words";
import { type StudioState, sanitizeState } from "./studio-state";

export { directionOf } from "./directions";

const fold = (s: string) =>
	s
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");

const HEX_RE = /#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/i;

function expandHex(h: string): string {
	const v = h.slice(1).toLowerCase();
	return `#${v.length === 3 ? [...v].map((c) => c + c).join("") : v}`;
}

/** The direction most of the words point at; the earlier word wins a tie. */
function fitting(tokens: string[]): Direction | undefined {
	let best: Direction | undefined;
	let score = 0;
	let first = Infinity;
	for (const d of DIRECTIONS) {
		const words = d.words.split(" ");
		const hits = tokens.filter((t) => words.includes(t));
		const at = hits.length ? tokens.indexOf(hits[0] as string) : Infinity;
		if (hits.length > score || (hits.length === score && at < first)) {
			[best, score, first] = [d, hits.length, at];
		}
	}
	return best;
}

/**
 * Turn a sentence into a theme. `matched` lists what fired (colour words, moods, hex), in the order
 * they appear, so the UI can echo "Understood: dark, blue, rounded". `name` and `mood` say which
 * direction the words landed on. Unknown input returns the default state with no matches.
 */
export function themeFromPrompt(prompt: string): {
	state: Partial<StudioState>;
	matched: string[];
	name?: string;
	mood?: string;
} {
	const raw = (prompt ?? "").slice(0, 600);
	const tokens = fold(raw).match(/[a-z0-9]+/g) ?? [];
	const direction = fitting(tokens);
	const known = new Set(direction?.words.split(" "));
	const patch: Partial<StudioState> = {};
	const matched = new Set<string>();
	let brand: string | undefined;

	// Rules fire in token order, so later words win on the same key.
	for (const tok of tokens) {
		const color = COLORS[COLOR_ALIASES[tok] ?? tok];
		const rule = RULES.find(([words]) => words.split(" ").includes(tok));
		if (rule) Object.assign(patch, rule[1]);
		// "black" and "white" are the colours of a direction that owns the word, not a brand.
		if (color && !known.has(tok)) brand ??= color;
		if (rule || color || known.has(tok)) matched.add(tok);
	}
	const hex = HEX_RE.exec(raw)?.[0];
	if (hex) {
		brand = expandHex(hex);
		matched.add(hex.toLowerCase());
	}
	if (brand) patch.brand = brand;

	if (matched.size === 0) return { state: sanitizeState({}), matched: [] };
	return {
		state: sanitizeState({ ...(direction && compose(direction)), ...patch }),
		matched: [...matched],
		name: direction?.name,
		mood: direction?.mood,
	};
}

// ─── Surprise me ─────────────────────────────────────────────────────────────

/** mulberry32: tiny seeded PRNG, uniform in [0, 1). */
function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** A theme does not come back within this many draws, the refill of the bag included. */
const RECENT = 10;

/**
 * A designed theme: one direction with small variations. Same arguments, same state.
 * `drawn` holds the ids drawn so far, oldest first: every direction comes once before any returns.
 * Pass the theme on screen as `after` and the next one comes from another family where the bag still has one.
 */
export function randomLook(
	seed: number,
	after?: Partial<StudioState>,
	drawn: readonly string[] = []
): StudioState {
	const rnd = mulberry32(Math.floor(seed) | 0);
	const int = (n: number) => Math.floor(rnd() * n);
	const bag = drawn.slice(drawn.length - (drawn.length % DIRECTIONS.length));
	const recent = drawn.slice(-RECENT);
	const fresh = DIRECTIONS.filter((d) => !bag.includes(d.id) && !recent.includes(d.id));
	const avoid = after && directionOf(after)?.family;
	const other = fresh.filter((d) => d.family !== avoid);
	const pool = other.length ? other : fresh;
	const direction = pool[int(pool.length)] as Direction;
	return compose(direction, {
		shape: int(direction.shapes.length),
		hue: rnd() * 8 - 4,
		light: rnd() * 0.02 - 0.01,
	});
}
