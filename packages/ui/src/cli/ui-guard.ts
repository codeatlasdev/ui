/**
 * `codeatlas-ui lint` (#383): the UI guard an app runs next to its linter. Biome and ESLint do not
 * read what a Svelte template renders, so these rules read the markup and the style blocks:
 *
 *   hex            a literal color (`#rrggbb`, `oklch(0 0 0)`, `white`): use a `--ca-*` token
 *   px             a raw `Npx` size (0 and 1px hairlines excepted): use a `--ca-space-*` / radius token
 *   inline-style   a `style=""` that sets anything but a custom property
 *   global-ca      `:global(.ca-*)` outside the allow-list: use a documented part, variable or data attribute
 *   i18n-literal   visible text in a `.svelte`/`.astro` template: read it from your messages
 *   forbidden-term a word the app bans (`forbiddenTerms` in ui-guard.config.json) in the visible text
 *                  of a `.svelte` template: whole word, any case unless `caseSensitive` (#1156)
 *   hard-navigation `location.href = "/x"` (or `location = `, `.assign()`, `.replace()`) to a page of
 *                  the app: a full reload; use goto(). Routes that must reload go in `reloadRoutes` in
 *                  ui-guard.config.json. Read in components and in .ts/.js modules, tests aside (#1155)
 *   layout-css     padding, margin or gap in rem/em off the spacing scale: use --ca-space-* (#920)
 *   breakpoint     a @media width off the 600 / 900 / 1200 / 1536 scale (a @container may use any)
 *   vh-offset      calc(var(--ca-vh) - <length>): a magic offset; use the shell's inset tokens
 *   fixed-width-row a growing (flex: 1) nowrap item without min-width: 0, so it cannot shrink
 *   nested-surface a Card or Surface directly inside another, or a Card anywhere inside a Card (a page
 *                  layout in between is a page inside a frame, not nesting): one frame per group (#1318)
 *   gutter         AppList, AppForm or AppSettings inside a PageShell without `embedded`: the page
 *                  gutter applied twice (layout-principles rule 1, #1318)
 *   viewport-unit  a height in 100vh / 100dvh / 100svh / 100lvh: use var(--ca-vh) (#1154)
 *   screen-floor   a minimum height of a screen minus something (`calc(100dvh - var(--bar))`) or a fraction
 *                  of a screen (`min-height: 60vh`): it reserves empty space under short content (#1084);
 *                  a full-height frame (`min-height: var(--ca-vh)`) is fine
 *   mixed-pair     `color` and `background` in one rule read `--ca-*` tokens that are not a guaranteed pair
 *                  of the contrast registry (#829): brand text on the brand fill, text on the raw seed
 *   motion         `transition: all`, or a transition or a finite animation longer than 300ms (#1003 R12):
 *                  name what moves, keep a UI response short; an endless loader is fine
 *   clip-to-screen a box of a screen's height (`height`, `block-size`, `max-height`) that hides its overflow:
 *                  content is cut at 200% zoom, with large text or a phone turned sideways (#1347); a
 *                  composed screen takes a minimum and grows, or the region scrolls
 *   fixed-bottom-offset a `position: fixed` box whose bottom is a literal length (`bottom: 64px`):
 *                  build it from tokens (--ca-shell-inset-bottom, --ca-safe-bottom, --ca-space-*)
 *   safe-area-bottom a fixed bar on the bottom edge (`bottom: 0`, top unset) that never adds
 *                  var(--ca-safe-bottom) or env(safe-area-inset-bottom): the home indicator covers it
 *   safe-area-top  a fixed bar on the top edge (`top: 0`, bottom unset) that never adds
 *                  var(--ca-safe-top) or env(safe-area-inset-top): the notch covers it (#1318)
 *   glass-border   a glass edge drawn as a `border` (`border-[var(--glass-border)]`, `border: … var(--ca-glass-border)`):
 *                  draw it as an inset `box-shadow`, the glass recipe (#1227)
 *   inline-backdrop a literal `backdrop-filter` (style attribute or CSS): set `data-ca-blur="<role>"` so the
 *                  theme's style drives every blur (#1227)
 *   own-edge       a `border*`, `outline*` or `box-shadow` that reads `--ca-outline-subtle|default|strong|control`
 *                  directly: name the intent with `--ca-edge-boundary`, `--ca-edge-separator` or `--ca-edge-surface` (#1464)
 *   outline-none   `outline: none|0` (or `outline-style: none`) outside `:not(:focus-visible)` and `[tabindex="-1"]`: the
 *                  core draws one ring; move it with `--ca-focus-offset`, do not remove it (#1464)
 *   edge-state     `:hover` or `:active` changing a `border*` or `outline*`: a state is a tonal layer, not a line (#1464)
 *   native-control a native `<select>` or `<input type=time|date|datetime-local|month|week|number|range|checkbox|radio|color>`
 *                  in a `.svelte` template: the kit has a component for each, and a native one ignores the theme, the
 *                  field variants, the focus ring and the sizes. The kit's own sources are not read (#1897)
 *
 * The layout rules follow /docs/getting-started/layout-principles/.
 * A `ca-ui-workaround(#n)` (or `ca-ui-workaround(pending: reason)`) marker on the line or the one above excuses it.
 * A file in `allow` (ui-guard.config.json) may define the app's own glass: its glass findings are reported as
 * `allowed:` and not counted. Exit 1 on any counted finding.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { BREAKPOINTS } from "../lib/components/Layout/breakpoints.ts";
import {
	CONTRAST_PAIRS,
	SURFACES as ON_SURFACES,
	SURFACE_TOKENS,
} from "../lib/theme/contrast-pairs.ts";
import { WORKAROUND_MARKER } from "./markers.ts";
import { isHiddenOrVendor, relPosix, walkFiles } from "./paths.ts";
import { svelteParser } from "./svelte-parse.ts";

export const GUARD_RULES = [
	"hex",
	"px",
	"inline-style",
	"global-ca",
	"i18n-literal",
	"forbidden-term",
	"hard-navigation",
	"layout-css",
	"breakpoint",
	"vh-offset",
	"fixed-width-row",
	"nested-surface",
	"gutter",
	"viewport-unit",
	"screen-floor",
	"clip-to-screen",
	"motion",
	"mixed-pair",
	"fixed-bottom-offset",
	"safe-area-bottom",
	"safe-area-top",
	"glass-border",
	"inline-backdrop",
	"own-edge",
	"outline-none",
	"edge-state",
	"native-control",
] as const;
export type GuardRule = (typeof GUARD_RULES)[number];

export interface GuardViolation {
	file: string;
	line: number;
	/** 1-based column of the match when the rule reads an offset (absent for a rule that reads a whole line). */
	column?: number;
	rule: GuardRule;
	message: string;
	/** A glass finding in an `allow`-listed file: reported, not counted. */
	allowed?: boolean;
}

/** A word or phrase the app's copy must not use, with the one to write instead (#1156). */
export interface ForbiddenTermEntry {
	term: string;
	/** Shown in the message: the word to write instead. */
	use?: string;
	/** Match only the case written here (default: any case). */
	caseSensitive?: boolean;
}
export type ForbiddenTerm = string | ForbiddenTermEntry;

export interface GuardOptions {
	/** Files (relative to cwd) where `:global(.ca-*)` is allowed (the app's one override sheet), and that may define the app's own glass (glass findings reported as allowed). */
	allow?: string[];
	/** Words the visible text of a template must not contain (`forbidden-term`). */
	forbiddenTerms?: readonly ForbiddenTerm[];
	/**
	 * Routes a hard navigation may target (`hard-navigation`): `/logout`, or `/auth/*` for every path
	 * under it. Query, hash and a trailing slash are ignored.
	 */
	reloadRoutes?: readonly string[];
	/** Only these rules (default: all). */
	rules?: readonly GuardRule[];
	/**
	 * The file is a source of the kit itself, not an app's (`native-control` does not read it). Default: the path
	 * says so (`packages/ui/src/lib/…`); `runGuard` and `runCheck` set it when run from the kit's own package.
	 */
	kit?: boolean;
}

export interface GuardConfig {
	allow: string[];
	forbiddenTerms: ForbiddenTerm[];
	reloadRoutes: string[];
}

const TERM_KEYS = new Set(["term", "use", "caseSensitive"]);

/**
 * Reads `ui-guard.config.json` (an absent file is an empty config). Throws naming the file and the
 * index of a `forbiddenTerms` entry that is not a word or `{ term, use?, caseSensitive? }`, or of a
 * `reloadRoutes` entry that is not a path, so a typo such as `{ "replace": … }` or `"logout"` stops
 * the run instead of silently checking nothing.
 */
export function loadGuardConfig(file: string): GuardConfig {
	if (!existsSync(file)) return { allow: [], forbiddenTerms: [], reloadRoutes: [] };
	const raw = JSON.parse(readFileSync(file, "utf8")) as {
		allow?: string[];
		forbiddenTerms?: unknown;
		reloadRoutes?: unknown;
	};
	const terms = raw.forbiddenTerms ?? [];
	const name = "ui-guard.config.json";
	if (!Array.isArray(terms)) throw new Error(`${name}: forbiddenTerms must be an array`);
	terms.forEach((t, i) => {
		const ok =
			typeof t === "string"
				? t.trim() !== ""
				: t !== null &&
					typeof t === "object" &&
					typeof t.term === "string" &&
					t.term.trim() !== "" &&
					(t.use === undefined || typeof t.use === "string") &&
					(t.caseSensitive === undefined || typeof t.caseSensitive === "boolean") &&
					Object.keys(t).every((k) => TERM_KEYS.has(k));
		if (!ok)
			throw new Error(
				`${name}: forbiddenTerms[${i}] must be a word or { "term": "word", "use"?: "replacement", "caseSensitive"?: true }`
			);
	});
	const routes = raw.reloadRoutes ?? [];
	if (!Array.isArray(routes)) throw new Error(`${name}: reloadRoutes must be an array`);
	routes.forEach((r, i) => {
		if (typeof r !== "string" || !/^\/(?!\/)/.test(r))
			throw new Error(
				`${name}: reloadRoutes[${i}] must be a path of the app, such as "/logout" or "/auth/*"`
			);
	});
	return { allow: raw.allow ?? [], forbiddenTerms: terms, reloadRoutes: routes };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Not a letter, mark or digit on either side: `cliente` does not match `clientes` or `clientela`. */
const WORD_EDGE = "[\\p{L}\\p{M}\\p{N}]";

function termMatchers(terms: readonly ForbiddenTerm[]): { re: RegExp; use?: string }[] {
	return terms.map((t) => {
		const e: ForbiddenTermEntry = typeof t === "string" ? { term: t } : t;
		// A phrase matches across any run of whitespace, line breaks included.
		const words = e.term.normalize("NFC").trim().split(/\s+/).map(escapeRe).join("\\s+");
		const re = new RegExp(
			`(?<!${WORD_EDGE})${words}(?!${WORD_EDGE})`,
			e.caseSensitive ? "gu" : "giu"
		);
		return { re, use: e.use };
	});
}

/** A module the app runs: read for hard-navigation only (#1155). */
const SCRIPT = /\.[cm]?[jt]s$/;
/** Tests and type declarations do not navigate the app. */
const NOT_APP_CODE = /\.(?:test|spec)\.[cm]?[jt]s$|\.d\.[cm]?ts$/;

/** `location`, `window.location`, `document.location`…, never `x.location` or `let location`. */
const LOCATION = String.raw`(?<![\w$.])(?<!\b(?:const|let|var)\s+)(?:(?:window|document|globalThis|self)\s*\.\s*)?location\b`;
/** What starts a navigation, up to its argument: `location[.href|.pathname] =`, `.assign(`, `.replace(`. */
const NAVIGATION = new RegExp(
	String.raw`${LOCATION}(?:\s*\.\s*(?:href|pathname))?\s*=(?!=)\s*|${LOCATION}\s*\.\s*(?:assign|replace)\s*\(\s*`,
	"g"
);
/** Before a bare `location =`: a destructuring pattern (`let { location = "/x" } = $props()`). */
const DESTRUCTURING = /(?:\b(?:const|let|var)\s*|\(\s*)\{[^{}]*$/;
/** A prefix that is the app's own origin: SvelteKit's `base`, or `location.origin`. */
const SAME_ORIGIN = /^\$\{\s*(?:base|(?:window\.)?location\.origin)\s*\}/;
/** A colour written out by function (`oklch(0 0 0)`), not a relative colour over a token (`oklch(from var(--x) …)`). */
const COLOR_FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*(?!from\b)/;
/** Properties whose value is a colour (or holds one): a named colour there is a literal colour. */
const COLOR_PROPERTY =
	/^(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left|block|inline)(?:-start|-end)?)?(?:-color)?|outline(?:-color)?|fill|stroke|(?:box|text)-shadow|caret-color|accent-color|text-decoration(?:-color)?|column-rule(?:-color)?)$/;
const NAMED_COLOR =
	/\b(?:white|black|red|green|blue|yellow|orange|purple|pink|gray|grey|silver|navy|teal|maroon|olive|lime|aqua|fuchsia)\b/;

/** Blank `//` and block comments outside string literals, keeping offsets and newlines. */
const blankScript = (s: string) =>
	s.replace(
		/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
		(c, str: string | undefined) => (str ? c : c.replace(/[^\n]/g, " "))
	);

/** The body of the string or template literal that opens at `i`, or undefined when there is none. */
function literalAt(s: string, i: number): string | undefined {
	const q = s[i];
	if (q !== '"' && q !== "'" && q !== "`") return undefined;
	let depth = 0;
	for (let j = i + 1; j < s.length; j++) {
		const c = s[j];
		if (c === "\\") {
			j++;
			continue;
		}
		if (depth) {
			if (c === "{") depth++;
			else if (c === "}") depth--;
			continue;
		}
		if (q === "`" && c === "$" && s[j + 1] === "{") {
			depth = 1;
			j++;
			continue;
		}
		if (c === q) return s.slice(i + 1, j);
		if (c === "\n" && q !== "`") return undefined;
	}
	return undefined;
}

/**
 * Where a literal navigates inside the app (`/orders`, `../login`, `?page=2`), or undefined when it
 * leaves the app (a scheme such as `https:` or `mailto:`, or `//host`), stays in the page (`#id`), or
 * starts with an expression the scan cannot read (`${apiOrigin}/x`).
 */
function internalTarget(literal: string): string | undefined {
	const s = literal.replace(SAME_ORIGIN, "");
	if (s.startsWith("${") || s.startsWith("#")) return undefined;
	if (/^[a-z][a-z\d+.-]*:/i.test(s) || /^[/\\]{2}/.test(s)) return undefined;
	return s;
}

/** `/logout` matches itself whatever its query, hash or trailing slash; `*` matches any run. */
function routeMatcher(routes: readonly string[]): (target: string) => boolean {
	const res = routes.map(
		(r) => new RegExp(`^${escapeRe(r.replace(/\/$/, "")).replaceAll("\\*", ".*")}/?$`)
	);
	return (target) => {
		const path = target.split(/[?#]/)[0] ?? "";
		return res.some((re) => re.test(path));
	};
}

/** Offsets and targets of the hard navigations to the app's own pages in `code` (comments blanked). */
function hardNavigations(code: string): { index: number; literal: string; target: string }[] {
	const out: { index: number; literal: string; target: string }[] = [];
	for (const m of code.matchAll(NAVIGATION)) {
		const literal = literalAt(code, m.index + m[0].length);
		const target = literal === undefined ? undefined : internalTarget(literal);
		if (literal === undefined || target === undefined) continue;
		const bare = !m[0].includes(".");
		if (bare && DESTRUCTURING.test(code.slice(Math.max(0, m.index - 300), m.index))) continue;
		out.push({ index: m.index, literal, target });
	}
	return out;
}

const MARKER = WORKAROUND_MARKER;
const lineOf = (s: string, i: number) => s.slice(0, i).split("\n").length;
const columnOf = (s: string, i: number) => i - s.lastIndexOf("\n", i - 1);
const newlines = (s: string) => s.split("\n").length - 1;
/** Blank comments but keep newlines, so offsets and line numbers stay those of the file. */
const blank = (s: string) =>
	s.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));

/** Regions of a file that hold CSS: the whole `.css` file, or the `<style>` blocks of a component. */
function cssRegions(file: string, src: string): { text: string; offset: number }[] {
	if (file.endsWith(".css")) return [{ text: src, offset: 0 }];
	// A `<style>` inside a module's string is code, not a stylesheet.
	if (SCRIPT.test(file)) return [];
	return [...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => ({
		text: m[1] ?? "",
		offset: (m.index ?? 0) + m[0].indexOf(">") + 1,
	}));
}

/** Text a template renders: words, not code, numbers or symbols. */
const HAS_WORDS = /\p{L}{2,}/u;
/** Attributes whose string value is shown to people. */
const TEXT_ATTRS: Record<string, true> = {
	label: true,
	title: true,
	placeholder: true,
	description: true,
	alt: true,
	"aria-label": true,
	helperText: true,
	emptyText: true,
	confirmLabel: true,
	cancelLabel: true,
};

interface TemplateNode {
	type: string;
	start: number;
	end: number;
	data?: string;
	name?: string;
	attributes?: { type: string; name?: string; start: number; value?: unknown }[];
	[key: string]: unknown;
}

interface TemplateText {
	/** Where i18n-literal reports it: the text node, or the attribute it is the value of. */
	index: number;
	/** Offset of `data` in the file, for a line inside a multi-line text. */
	start: number;
	data: string;
	/** A whole text node, or the one plain string of an attribute (what i18n-literal reads). */
	whole: boolean;
}

/** Text a template shows: text nodes and the literal parts of text attributes; never `{…}` or script. */
function templateText(src: string): TemplateText[] {
	const out: TemplateText[] = [];
	const ast = svelteParser.parse(src);
	const walk = (node: unknown) => {
		if (!node || typeof node !== "object") return;
		if (Array.isArray(node)) {
			for (const n of node) walk(n);
			return;
		}
		const n = node as TemplateNode;
		if (n.type === "Text" && n.data)
			out.push({ index: n.start, start: n.start, data: n.data, whole: true });
		if (n.type === "RegularElement" || n.type === "Component")
			for (const a of n.attributes ?? []) {
				if (a.type !== "Attribute" || !a.name || !(a.name in TEXT_ATTRS)) continue;
				const v = a.value;
				// A plain string attribute is `[Text]`; `label={t.save}` is an ExpressionTag;
				// `title="Novo {x}"` is `[Text, ExpressionTag]`, whose Text part is still shown.
				const nodes = (Array.isArray(v) ? v : []) as TemplateNode[];
				for (const t of nodes)
					if (t.type === "Text" && t.data)
						out.push({ index: a.start, start: t.start, data: t.data, whole: nodes.length === 1 });
			}
		for (const key of Object.keys(n)) {
			if (key === "parent" || key === "expression" || key === "attributes") continue;
			const v = n[key];
			if (v && typeof v === "object") walk(v);
		}
	};
	walk(ast.fragment);
	return out;
}

/** A source of the kit in this repository, from the repository root. */
const KIT_SOURCE = /(?:^|\/)packages\/ui\/src\/lib\//;

/** Whether `cwd` is the kit's own package (`@codeatlasdev/ui`), whose sources may use native controls. */
export function isKitPackage(cwd: string): boolean {
	try {
		return (
			(JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")) as { name?: unknown }).name ===
			"@codeatlasdev/ui"
		);
	} catch {
		return false;
	}
}

/** What to use instead of a native control, by `<input type>` (a `<select>` is the key `select`). */
const NATIVE_CONTROLS: Record<string, string> = {
	select: "Select (or Combobox for a searchable list)",
	time: "TimeField (or TimePicker)",
	date: "DateField (or DatePicker)",
	"datetime-local": "DateField with TimeField (or DatePicker)",
	month: "MonthPicker",
	week: "DatePicker",
	number: "NumberField",
	range: "SliderField",
	checkbox: "Checkbox (or Switch for an on/off setting)",
	radio: "RadioGroup",
	color: "ColorField",
};

/** The native controls of a template: where each starts and what the kit offers instead. */
function nativeControls(src: string): { index: number; control: string; use: string }[] {
	const out: { index: number; control: string; use: string }[] = [];
	const walk = (node: unknown) => {
		if (!node || typeof node !== "object") return;
		if (Array.isArray(node)) {
			for (const c of node) walk(c);
			return;
		}
		const n = node as TemplateNode;
		if (n.type === "RegularElement" && (n.name === "select" || n.name === "input")) {
			// A plain `type="number"` is `[Text]`; `type={kind}` is an ExpressionTag and cannot be read.
			const attr = n.attributes?.find(
				(a) => a.type === "Attribute" && a.name?.toLowerCase() === "type"
			);
			const value = Array.isArray(attr?.value) ? (attr.value as TemplateNode[]) : [];
			const type =
				value.length === 1 && value[0]?.type === "Text"
					? value[0].data?.trim().toLowerCase()
					: undefined;
			const key = n.name === "select" ? "select" : type;
			const use = key === undefined ? undefined : NATIVE_CONTROLS[key];
			if (use)
				out.push({
					index: n.start,
					control: n.name === "select" ? "<select>" : `<input type="${type}">`,
					use,
				});
		}
		for (const key of Object.keys(n)) {
			if (key === "parent" || key === "expression" || key === "attributes") continue;
			const v = n[key];
			if (v && typeof v === "object") walk(v);
		}
	};
	walk(svelteParser.parse(src).fragment);
	return out;
}

const SURFACES = new Set(["Card", "Surface"]);

/** Page layouts: a Card holding one is a page shown in a frame (a demo, a preview), not nesting. */
const PAGE_LAYOUTS = new Set(["PageShell", "PageFrame", "AppList", "AppForm", "AppSettings"]);
/** Page layouts that pad the page themselves, so inside a PageShell they need `embedded`. */
const PADDED_PAGES = new Set(["AppList", "AppForm", "AppSettings"]);

/**
 * Template findings that need the tree: a surface directly inside another, a Card anywhere inside a
 * Card with no page layout between them, and a padded page layout inside a PageShell without
 * `embedded`. Positions are the offending component's start.
 */
function templateLayout(src: string): { nested: number[]; gutter: number[] } {
	const nested = new Set<number>();
	const gutter: number[] = [];
	const walk = (node: unknown, inCard: boolean, inShell: boolean) => {
		if (!node || typeof node !== "object") return;
		if (Array.isArray(node)) {
			for (const c of node) walk(c, inCard, inShell);
			return;
		}
		const n = node as TemplateNode;
		let card = inCard;
		let shell = inShell;
		if (n.type === "Component") {
			const name = n.name ?? "";
			if (SURFACES.has(name)) {
				const first = (n.fragment as { nodes: TemplateNode[] }).nodes.find(
					(c) => c.type !== "Text" || c.data?.trim()
				);
				if (first?.type === "Component" && SURFACES.has(first.name ?? "")) nested.add(first.start);
			}
			if (name === "Card" && inCard) nested.add(n.start);
			if (PADDED_PAGES.has(name) && inShell && !n.attributes?.some((a) => a.name === "embedded"))
				gutter.push(n.start);
			card = name === "Card" ? true : PAGE_LAYOUTS.has(name) ? false : inCard;
			shell = name === "PageShell" ? true : PADDED_PAGES.has(name) ? false : inShell;
		}
		for (const key of Object.keys(n)) {
			if (key === "parent" || key === "expression" || key === "attributes") continue;
			const v = n[key];
			if (v && typeof v === "object") walk(v, card, shell);
		}
	};
	walk(svelteParser.parse(src).fragment, false, false);
	return { nested: [...nested].sort((a, b) => a - b), gutter };
}

const scale: number[] = Object.values(BREAKPOINTS);

/** A literal full viewport height: the regex of the package's own `lint:tokens` viewport-unit. */
const RAW_VIEWPORT = /(?<![\w.-])100(?:vh|dvh|svh|lvh)\b/;
/** `height`, `min-height`, `max-height` and their logical `block-size` forms, never `line-height`. */
const HEIGHT_DECL = /(?<![\w-])((?:min-|max-)?(?:height|block-size))\s*:\s*([^;{}]+)/g;
/** What clears the home indicator: the token or the env() it reads. */
const SAFE_BOTTOM = /var\(\s*--ca-safe-bottom\b|env\(\s*safe-area-inset-bottom\b/;
/** What clears the notch and the status bar: the token or the env() it reads. */
const SAFE_TOP = /var\(\s*--ca-safe-top\b|env\(\s*safe-area-inset-top\b/;
const GLASS_BORDER = "glass edge as a border: draw it as an inset box-shadow (the glass recipe)";
const INLINE_BACKDROP =
	'literal backdrop-filter: set data-ca-blur="<role>" so the theme drives the blur';

/** A value split on whitespace outside parentheses: `auto calc(1px + 2px) 0` is three parts. */
function valueParts(value: string): string[] {
	const parts: string[] = [];
	let depth = 0;
	let part = "";
	for (const c of value.replace(/!\s*important/i, "").trim()) {
		if (c === "(") depth++;
		else if (c === ")") depth--;
		if (depth === 0 && /\s/.test(c)) {
			if (part) parts.push(part);
			part = "";
		} else part += c;
	}
	if (part) parts.push(part);
	return parts;
}

interface Edge {
	value: string;
	/** Offset of the declaration that set it, in the block body. */
	index: number;
}

/**
 * The `position` of a rule block and its top and bottom edges, the last declaration winning:
 * `top`/`bottom`, `inset-block-start`/`-end`, and the `inset-block` and `inset` shorthands.
 */
function fixedBox(body: string): { top?: Edge; bottom?: Edge } | undefined {
	let position: string | undefined;
	const box: { top?: Edge; bottom?: Edge } = {};
	for (const d of body.matchAll(/(?<![\w-])([a-z-]+)\s*:\s*([^;]+)/g)) {
		const v = valueParts(d[2] ?? "");
		const index = d.index ?? 0;
		const set = (top: string | undefined, bottom: string | undefined) => {
			if (top !== undefined) box.top = { value: top, index };
			if (bottom !== undefined) box.bottom = { value: bottom, index };
		};
		const prop = d[1];
		if (prop === "position") position = v[0];
		else if (prop === "top" || prop === "inset-block-start") set(v[0], undefined);
		else if (prop === "bottom" || prop === "inset-block-end") set(undefined, v[0]);
		// inset-block: start [end]; inset: top [right [bottom [left]]], bottom = top when absent.
		else if (prop === "inset-block") set(v[0], v[1] ?? v[0]);
		else if (prop === "inset") set(v[0], v[2] ?? v[0]);
	}
	return position === "fixed" ? box : undefined;
}

const isZero = (v: string) => /^[+-]?[\d.]+[a-z]*$/i.test(v) && Number.parseFloat(v) === 0;
/** A non-zero length written out (`64px`, `4.5rem`, `calc(100% - 64px)`), with no token in it. */
const isLiteralLength = (v: string) =>
	!/\b(?:var|env)\(/.test(v) &&
	[...v.matchAll(/(?<![\w.-])(\d*\.?\d+)[a-z]+\b/gi)].some((m) => Number(m[1]) !== 0);

export function guardSource(
	file: string,
	src: string,
	{ allow = [], forbiddenTerms = [], reloadRoutes = [], rules, kit }: GuardOptions = {}
): GuardViolation[] {
	const out: GuardViolation[] = [];
	const lines = src.split("\n");
	const excused = (line: number) =>
		[lines[line - 1], lines[line - 2]].some((l) => l !== undefined && MARKER.test(l));
	const report = (line: number, rule: GuardRule, message: string, column?: number) => {
		if (rules && !rules.includes(rule)) return;
		if (!excused(line)) out.push({ file, line, rule, message, ...(column ? { column } : {}) });
	};
	// Glass findings in an `allow`-listed file are kept, marked allowed: reported, not counted (#1227).
	const glass = (index: number, rule: GuardRule, message: string) => {
		const line = lineOf(src, index);
		if ((rules && !rules.includes(rule)) || excused(line)) return;
		const column = columnOf(src, index);
		out.push({
			file,
			line,
			column,
			rule,
			message,
			...(allow.includes(file) ? { allowed: true } : {}),
		});
	};
	const add = (index: number, rule: GuardRule, message: string) =>
		report(lineOf(src, index), rule, message, columnOf(src, index));

	const bare = blank(src);
	for (const { text, offset } of cssRegions(file, bare)) {
		// An attribute selector matches text another tool wrote (`[style*='--shiki-light:#66707B']`): it is not a colour.
		const painted = text.replace(/\[[^\]]*\]/g, (s) => " ".repeat(s.length));
		for (const m of painted.matchAll(/#[0-9a-fA-F]{3,8}\b/g))
			add(offset + (m.index ?? 0), "hex", "literal color: use a --ca-* token");
		// A declaration value only: not a media query, and not the fallback inside var(--x, 12px).
		// At-rule preludes (`@media (min-width: 900px)`) are conditions, not sizes: blank them, keep offsets.
		const values = text.replace(/@(?:media|container|supports)[^{]*/g, (c) => " ".repeat(c.length));
		for (const decl of values.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)[;}]?/g)) {
			if (decl[1].startsWith("--")) continue;
			const value = decl[2].replace(/var\([^)]*\)/g, "");
			// A colour written out by function or by name is as literal as a hex (#1712); a relative colour
			// over a token and a mix of tokens are not.
			if (COLOR_FN.test(value) || (COLOR_PROPERTY.test(decl[1]) && NAMED_COLOR.test(value)))
				add(offset + (decl.index ?? 0), "hex", "literal color: use a --ca-* token");
			const px = value
				.match(/(?<![\w.-])(\d*\.?\d+)px\b/g)
				?.filter((p) => p !== "0px" && p !== "1px");
			if (px?.length)
				add(
					offset + (decl.index ?? 0),
					"px",
					`raw size ${px[0]}: use a --ca-space-* or radius token`
				);
		}
		// The scale from BREAKPOINTS; max-width sits 0.02px below a step so both sides never
		// match at the exact width (#916): `max-width: 899.98px`, `min-width: 900px`.
		for (const q of text.matchAll(/@media[^{]*/g))
			for (const m of q[0].matchAll(/\((max|min)-width:\s*([0-9.]+)px\)/g)) {
				const w = Number(m[2]);
				const ok =
					m[1] === "max" ? scale.some((s) => Math.abs(w - (s - 0.02)) < 0.001) : scale.includes(w);
				if (ok) continue;
				const near = scale.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));
				const fix = m[1] === "max" ? `${near - 0.02}px` : `${near}px`;
				add(
					offset + (q.index ?? 0) + (m.index ?? 0),
					"breakpoint",
					`@media ${m[1]}-width ${m[2]}px: use ${m[1]}-width ${fix} (the ${scale.join(" / ")} scale, max-width 0.02px below), or @container`
				);
			}
		for (const decl of values.matchAll(
			/(?<![\w-])(padding|margin|gap|row-gap|column-gap)(?:-[a-z-]+)?\s*:\s*([^;{}]+)[;}]?/g
		)) {
			const value = decl[2].replace(/var\([^)]*\)/g, "");
			if (/(?<![\w.-])\d*\.?\d+(rem|em)\b/.test(value))
				add(
					offset + (decl.index ?? 0),
					"layout-css",
					`${decl[1]} off the spacing scale: use --ca-space-*`
				);
		}
		for (const m of text.matchAll(/calc\(\s*var\(--ca-vh\)\s*-\s*[\d.]+(?:rem|px|em)/g))
			add(
				offset + (m.index ?? 0),
				"vh-offset",
				"magic offset from the viewport height: use the shell inset tokens (--ca-shell-inset-*)"
			);
		for (const block of text.matchAll(/\{([^{}]*)\}/g)) {
			const body = block[1] ?? "";
			if (
				/white-space\s*:\s*nowrap/.test(body) &&
				/flex\s*:\s*1\b|flex-grow\s*:\s*[1-9]/.test(body) &&
				!/min-width\s*:\s*0/.test(body) &&
				// overflow other than visible makes the automatic minimum width 0 already.
				!/overflow(?:-x)?\s*:\s*(?:hidden|auto|scroll|clip)/.test(body)
			)
				add(
					offset + (block.index ?? 0),
					"fixed-width-row",
					"a growing nowrap item needs min-width: 0 (and an ellipsis) to shrink"
				);
		}
		// Mobile (#1154). `values` keeps `@supports (height: 100dvh)` out; a var() fallback is the token's.
		for (const decl of values.matchAll(HEIGHT_DECL)) {
			const raw = decl[2]?.replace(/var\([^)]*\)/g, "").match(RAW_VIEWPORT)?.[0];
			if (raw)
				add(
					offset + (decl.index ?? 0),
					"viewport-unit",
					`${decl[1]}: ${raw}: use var(--ca-vh) (the dynamic viewport, 100vh where unsupported), or var(--ca-vh-min) for a section that must fit with the browser bars shown`
				);
		}
		// #1084: a floor of "a screen minus the bars" leaves a blank screen under short content.
		for (const decl of values.matchAll(HEIGHT_DECL)) {
			if (!decl[1].startsWith("min-")) continue;
			const v = decl[2] ?? "";
			const screen = /\d*\.?\d+(?:vh|dvh|svh|lvh)\b|var\(\s*--ca-(?:vh|vh-min|app-h)\b/;
			const minus = /calc\([^;]*-\s/.test(v) && screen.test(v);
			const fraction = (v
				.replace(/var\([^)]*\)/g, "")
				.match(/(?<![\w.-])(\d*\.?\d+)(?:vh|dvh|svh|lvh)\b/) ?? [])[1];
			// A literal offset from --ca-vh is vh-offset's finding; do not report it twice.
			const vhOffset = /calc\(\s*var\(--ca-vh\)\s*-\s*[\d.]+(?:rem|px|em)/.test(v);
			if ((minus && !vhOffset) || (fraction !== undefined && Number(fraction) < 100))
				add(
					offset + (decl.index ?? 0),
					"screen-floor",
					`${decl[1]}: ${v.trim()}: a floor of a screen leaves blank space under short content (#1084); let the content set the height, or reserve the shape of content that arrives on its own`
				);
		}
		// #829: text and background from one guaranteed pair.
		for (const block of values.matchAll(/\{([^{}]*)\}/g)) {
			const body = block[1] ?? "";
			const fg = /(?<![\w-])color\s*:\s*var\(\s*(--ca-[\w-]+)/.exec(body);
			const bg = /(?<![\w-])background(?:-color)?\s*:\s*var\(\s*(--ca-[\w-]+)/.exec(body);
			if (!fg || !bg) continue;
			const [f, b] = [fg[1], bg[1]];
			const onSurface = (SURFACE_TOKENS as readonly string[]).includes(b);
			const paired = CONTRAST_PAIRS.some(
				(p) => p.fg === f && (p.on === b || (p.on === ON_SURFACES && onSurface))
			);
			if (paired) continue;
			const use = CONTRAST_PAIRS.filter((p) => p.on === b).map((p) => p.fg);
			const hint = use.length
				? `on ${b} use ${[...new Set(use)].join(" or ")}`
				: onSurface
					? "on a surface use --ca-text-* or --ca-brand-text"
					: `${b} carries no text: put text on a fill that has a pair (--ca-brand-fill with --ca-brand-contrast)`;
			add(
				offset + (block.index ?? 0) + 1 + (bg.index ?? 0),
				"mixed-pair",
				`${f} on ${b} is not a guaranteed pair (#829): ${hint}`
			);
		}
		// #1003 R12: motion names what moves and stays short.
		for (const m of values.matchAll(
			/(?<![\w-])(transition(?:-property)?|transition-duration|animation(?:-duration)?)\s*:\s*([^;{}]+)/g
		)) {
			const [, prop, value] = m;
			const at = offset + (m.index ?? 0);
			if (/^transition(?:-property)?$/.test(prop) && /(?:^|[\s,])all\b/.test(value)) {
				add(
					at,
					"motion",
					`${prop}: ${value.trim()}: name the properties that move (opacity, transform…), not all (#1003)`
				);
				continue;
			}
			if (prop.startsWith("animation") && /\binfinite\b/.test(value)) continue;
			const slow = [
				...value.replace(/var\([^)]*\)/g, "").matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g),
			]
				.map(([, n, u]) => Number(n) * (u === "s" ? 1000 : 1))
				.find((ms) => ms > 300);
			if (slow !== undefined)
				add(
					at,
					"motion",
					`${prop}: ${value.trim()}: ${slow}ms is slow for a UI response; keep it at 300ms or less, or use the --ca-duration-* tokens (#1003)`
				);
		}
		// #1464: edges by intent, one focus ring, states as a layer.
		for (const rule of values.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
			const sel = rule[1] ?? "";
			const body = rule[2] ?? "";
			const bodyAt = offset + (rule.index ?? 0) + sel.length + 1;
			for (const decl of body.matchAll(
				/(?<![\w-])(border(?:-[a-z-]+)?|outline(?:-color)?|box-shadow)\s*:\s*([^;]*)/g
			)) {
				const raw = /var\(\s*--ca-outline-(subtle|default|strong|control)\b/.exec(decl[2] ?? "");
				if (raw)
					add(
						bodyAt + (decl.index ?? 0),
						"own-edge",
						`${decl[1]} reads the raw scale --ca-outline-${raw[1]}: name the intent, --ca-edge-boundary (a control nothing else marks), --ca-edge-separator (a divider) or --ca-edge-surface (a card or layer outline) (#1464)`
					);
			}
			// A ring removed for the pointer (`:focus:not(:focus-visible)`) or a container only script focuses is fine.
			if (!/:not\(\s*:focus-visible\s*\)|\[tabindex=["']?-1/.test(sel))
				for (const decl of body.matchAll(
					/(?<![\w-])outline(?:-style)?\s*:\s*(?:none|0)(?![\w.-])/g
				))
					add(
						bodyAt + (decl.index ?? 0),
						"outline-none",
						"outline removed: the core draws one ring and shows it by modality; move it with --ca-focus-offset, colour it with --ca-focus-ring, or limit the reset to :focus:not(:focus-visible) (#1464)"
					);
			if (/:(?:hover|active)\b/.test(sel))
				for (const decl of body.matchAll(
					/(?<![\w-])(border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-(?:color|width|style))?|outline(?:-(?:color|width|style|offset))?)\s*:/g
				))
					add(
						bodyAt + (decl.index ?? 0),
						"edge-state",
						`${decl[1]} changes on :hover/:active: a state is a tonal layer (--ca-action-hover, --ca-action-selected), not a line (#1464)`
					);
		}
		// #1347: a screen-high box that hides what does not fit.
		for (const block of values.matchAll(/\{([^{}]*)\}/g)) {
			const body = block[1] ?? "";
			if (!/overflow(?:-y|-block)?\s*:\s*(?:hidden|clip)\b/.test(body)) continue;
			for (const decl of body.matchAll(HEIGHT_DECL)) {
				if (decl[1].startsWith("min-")) continue;
				const v = decl[2] ?? "";
				if (/\d*\.?\d+(?:vh|dvh|svh|lvh)\b|var\(\s*--ca-(?:vh|vh-min|app-h|screen-h)\b/.test(v))
					add(
						offset + (block.index ?? 0) + 1 + (decl.index ?? 0),
						"clip-to-screen",
						`${decl[1]}: ${v.trim()} with overflow hidden cuts content at 200% zoom, large text or a phone sideways (#1347): use min-block-size and let it grow, or let the region scroll`
					);
			}
		}
		for (const block of text.matchAll(/\{([^{}]*)\}/g)) {
			const body = block[1] ?? "";
			const box = fixedBox(body);
			if (
				box?.top &&
				isZero(box.top.value) &&
				(!box.bottom || box.bottom.value === "auto") &&
				!SAFE_TOP.test(body)
			)
				add(
					offset + (block.index ?? 0) + 1 + box.top.index,
					"safe-area-top",
					"fixed bar on the top edge without the safe area: add var(--ca-safe-top) to its padding-top (or top), or the notch covers it"
				);
			if (!box?.bottom) continue;
			const at = offset + (block.index ?? 0) + 1 + box.bottom.index;
			if (isLiteralLength(box.bottom.value))
				add(
					at,
					"fixed-bottom-offset",
					`fixed box ${box.bottom.value} from the bottom: build the offset from tokens (--ca-shell-inset-bottom, --ca-bottom-nav-h + --ca-safe-bottom, --ca-space-*)`
				);
			const bar = isZero(box.bottom.value) && (!box.top || box.top.value === "auto");
			if (bar && !SAFE_BOTTOM.test(body))
				add(
					at,
					"safe-area-bottom",
					"fixed bar on the bottom edge without the safe area: add var(--ca-safe-bottom) to its padding-bottom (or height), or the home indicator covers it"
				);
		}
		for (const m of text.matchAll(/:global\(\s*\.ca-[\w-]+/g))
			if (!allow.includes(file))
				add(
					offset + (m.index ?? 0),
					"global-ca",
					"targets a .ca-* class outside the allow-list: use a documented part, variable or data attribute"
				);
		// #1227: the glass edge is an inset shadow, and blur goes through data-ca-blur roles.
		for (const decl of text.matchAll(
			/(?<![\w-])(border(?:-[a-z-]+)?)\s*:\s*([^;{}]*glass-border[^;{}]*)/g
		))
			glass(offset + (decl.index ?? 0), "glass-border", GLASS_BORDER);
		for (const decl of text.matchAll(/(?<![\w-])(?:-webkit-)?backdrop-filter\s*:/g))
			glass(offset + (decl.index ?? 0), "inline-backdrop", INLINE_BACKDROP);
	}

	if (/\.(svelte|astro)$/.test(file)) {
		const markup = bare.replace(/<style\b[\s\S]*?<\/style>|<script\b[\s\S]*?<\/script>/g, (c) =>
			c.replace(/[^\n]/g, " ")
		);
		for (const m of markup.matchAll(/\sstyle=("([^"]*)"|'([^']*)')/g)) {
			const value = m[2] ?? m[3] ?? "";
			// Dynamic custom properties are the one allowed use: `style="--bar-w:{pct}%"`.
			const props = value
				.split(";")
				.map((p) => p.trim())
				.filter(Boolean);
			if (props.some((p) => !p.startsWith("--")))
				add(
					m.index ?? 0,
					"inline-style",
					"inline style: use a class with tokens (only --custom-properties may be inline)"
				);
		}
		for (const m of markup.matchAll(/\sstyle=("([^"]*)"|'([^']*)')/g))
			if (/(?:^|;)\s*(?:-webkit-)?backdrop-filter\s*:/.test(m[2] ?? m[3] ?? ""))
				glass(m.index ?? 0, "inline-backdrop", INLINE_BACKDROP);
		for (const m of markup.matchAll(/\sclass=("([^"]*)"|'([^']*)')/g))
			if (/(?:^|\s)border(?:-[a-z]+)?-\[[^\]]*glass-border[^\]]*\]/.test(m[2] ?? m[3] ?? ""))
				glass(m.index ?? 0, "glass-border", GLASS_BORDER);
		// .astro has no Svelte AST: an opening tag, minus `=>` in attributes, not self-closing.
		let nested: number[] = [];
		let gutter: number[] = [];
		if (file.endsWith(".svelte"))
			try {
				({ nested, gutter } = templateLayout(src));
			} catch {
				// A file svelte cannot parse is the compiler's error to report, not the guard's.
			}
		else
			nested = [
				...markup.matchAll(/<(?:Card|Surface)\b(?:[^>]|=>)*?(?<!\/)>\s*(<(?:Card|Surface)\b)/g),
			].map((m) => (m.index ?? 0) + m[0].lastIndexOf(m[1] ?? "<"));
		for (const index of nested)
			add(
				index,
				"nested-surface",
				"a surface directly inside another: separate with a divider or spacing, one frame per group"
			);
		for (const index of gutter)
			add(
				index,
				"gutter",
				"a page layout inside a PageShell pads the page a second time: pass `embedded` (one gutter per level)"
			);
	}
	if (file.endsWith(".svelte")) {
		const terms = termMatchers(forbiddenTerms);
		try {
			for (const t of templateText(src)) {
				if (t.whole && HAS_WORDS.test(t.data))
					add(
						t.index,
						"i18n-literal",
						`visible text "${t.data.trim().slice(0, 30)}": read it from your messages`
					);
				// NFC keeps line breaks, so the line is the text's own plus the breaks before the match.
				const text = t.data.normalize("NFC");
				const hits = terms
					.flatMap(({ re, use }) => [...text.matchAll(re)].map((m) => ({ m, use })))
					.sort((a, b) => a.m.index - b.m.index);
				for (const { m, use } of hits)
					report(
						lineOf(src, t.start) + newlines(text.slice(0, m.index)),
						"forbidden-term",
						`"${m[0].replace(/\s+/g, " ")}" is a forbidden term${use ? `: write "${use}"` : ""} (forbiddenTerms in ui-guard.config.json)`
					);
			}
		} catch {
			// A file svelte cannot parse is the compiler's error to report, not the guard's.
		}
	}
	if (
		file.endsWith(".svelte") &&
		!(kit ?? KIT_SOURCE.test(file)) &&
		(!rules || rules.includes("native-control"))
	) {
		try {
			for (const { index, control, use } of nativeControls(src))
				add(
					index,
					"native-control",
					`native ${control} ignores the theme, the field variants, the focus ring and the sizes: use ${use} (#1897)`
				);
		} catch {
			// A file svelte cannot parse is the compiler's error to report, not the guard's.
		}
	}
	// Script blocks, event handlers in the markup and modules: a SvelteKit app navigates with goto().
	const component = /\.(svelte|astro)$/.test(file);
	if (component || SCRIPT.test(file)) {
		let code = blankScript(src);
		if (component) code = code.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));
		const reloadable = routeMatcher(reloadRoutes);
		for (const { index, literal, target } of hardNavigations(code))
			if (!reloadable(target))
				add(
					index,
					"hard-navigation",
					`"${literal.slice(0, 40)}" reloads the whole app: use goto() (navigate() with Astro's ClientRouter), or list the route in reloadRoutes (ui-guard.config.json) if it must reload`
				);
	}
	return out;
}

const SOURCE = /\.(svelte|astro|css)$/;
const collect = (path: string): string[] =>
	walkFiles(path, {
		skip: isHiddenOrVendor,
		test: (name) => SOURCE.test(name) || (SCRIPT.test(name) && !NOT_APP_CODE.test(name)),
	});

export interface RunGuardOptions extends GuardOptions {
	cwd?: string;
	log?: (line: string) => void;
}

/** 0 on a clean tree, 1 when any rule fired. */
export function runGuard(
	targets: string[],
	{
		cwd = process.cwd(),
		log = console.log,
		allow = [],
		forbiddenTerms,
		reloadRoutes,
		rules,
	}: RunGuardOptions = {}
): number {
	const kit = isKitPackage(cwd) || undefined;
	const files = [...new Set(targets.flatMap((t) => collect(resolve(cwd, t))))];
	let count = 0;
	for (const file of files) {
		const rel = relPosix(cwd, file);
		for (const v of guardSource(rel, readFileSync(file, "utf8"), {
			allow,
			forbiddenTerms,
			reloadRoutes,
			rules,
			kit,
		})) {
			if (v.allowed) {
				log(`allowed: ${v.file}:${v.line} ${v.rule} (allow in ui-guard.config.json)`);
				continue;
			}
			log(`${v.file}:${v.line} ${v.rule} ${v.message}`);
			count++;
		}
	}
	log(count ? `\n${count} finding${count === 1 ? "" : "s"}.` : "ui guard: clean.");
	return count ? 1 : 0;
}
