import { existsSync, readFileSync } from "node:fs";
import { walkFiles } from "../paths.ts";
import { unstableSelectors } from "../workarounds-selectors.ts";
import type { Catalog } from "./catalog.ts";
import { nearest } from "./nearest.ts";
import { useAt } from "./token-kinds.ts";
import type { Edit } from "./types.ts";

/** A finding at an offset of the file: the rule id, what was measured and the fix. */
/** `later`: a finding this minor added to a rule that already failed: it reports and does not (`later-rules.ts`). */
export type Report = (
	rule: string,
	offset: number,
	measured: string,
	fix: string,
	later?: true,
	edit?: Edit
) => void;

/**
 * `--ca-x:` (CSS, a `style` attribute), `"--ca-x":` (a token map) or Svelte's `style:--ca-x={…}`: a name the app
 * itself defines.
 */
const DECLARED = /["']?(--ca-[A-Za-z0-9_-]+)["']?\s*:|style:(--ca-[A-Za-z0-9_-]+)/g;
const USED = /var\(\s*(--ca-[A-Za-z0-9_-]+)/g;
/** Comments, blanked to spaces so every offset stays where it was: a doc example is not a use. */
const blankComments = (src: string) =>
	src.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));
/**
 * The names people guess first for the type scale (a t-shirt scale, #1891): edit distance points them at a heading
 * (`sm` is closer to `h1` than to `body2`), so the fix names the token the guess means.
 */
const GUESSES: Record<string, string> = {
	"--ca-font-size-xs": "--ca-font-size-caption",
	"--ca-font-size-sm": "--ca-font-size-body2",
	"--ca-font-size-md": "--ca-font-size-body1",
};

/**
 * Every `--ca-*` the library defines: its tokens, its components' variables, and the knobs its style sheets
 * declare or read with a default (`--ca-sticky-top`). A read with no default (`var(--ca-space-0)`) defines nothing.
 */
export function libraryTokens(tokens: Iterable<string>, variables: Iterable<string>, sheets = "") {
	const known = new Set([...tokens, ...variables]);
	for (const m of sheets.matchAll(/(--ca-[\w-]+)\s*:|var\(\s*(--ca-[\w-]+)\s*,/g))
		known.add(m[1] ?? m[2]);
	return known;
}

/** The text of every `.css` under `dir` (the package's style sheets), or "" when there is none. */
export const readSheets = (dir: string) =>
	existsSync(dir)
		? walkFiles(dir, { test: (n) => n.endsWith(".css") })
				.map((f) => readFileSync(f, "utf8"))
				.join("\n")
		: "";

/** The `--ca-*` names a source declares. */
export function declaredTokens(src: string): Set<string> {
	return new Set([...blankComments(src).matchAll(DECLARED)].map((m) => m[1] ?? m[2]));
}

/**
 * The styling checks of a file: CSS on a `.ca-*` class that is not a stable part (`part-override`), and a
 * `var(--ca-*)` that neither the library nor the app defines (`unknown-token`): the browser silently takes the
 * fallback, or nothing. A token in a property of another kind (`color` set to a `font` shorthand) is `token-kind`: it is
 * invalid at computed time, as silently (#2230). `declared` are the names the rest of the app defines.
 */
export function checkStyling(
	src: string,
	file: string,
	catalog: Catalog,
	report: Report,
	lineStart: (line: number) => number,
	declared: () => ReadonlySet<string> = () => new Set()
) {
	for (const s of unstableSelectors(src, file, catalog.stableParts))
		report(
			"part-override",
			lineStart(s.line) + s.column - 1,
			`\`.${s.name}\` is not a stable part`,
			partFix(s.name, catalog)
		);
	const { tokens } = catalog;
	if (!tokens) return;
	const own = declaredTokens(src);
	const code = blankComments(src);
	for (const m of code.matchAll(USED)) {
		const name = m[1];
		const next = code[(m.index ?? 0) + m[0].length];
		// `var(--ca-semantic-{tone})`, `"var(--ca-text-" + role`: the name is built at run time. `--ca-token-*`: the
		// app's domain tokens, which its theme generates (`tokens.status.won` is `--ca-token-status-won`).
		if (next === "{" || next === "$" || name.endsWith("-") || name.startsWith("--ca-token-"))
			continue;
		if (own.has(name)) continue;
		const use = useAt(code, m.index);
		const kind = catalog.kinds.get(name);
		if (use?.direct && kind && !use.accepts.includes(kind) && !declared().has(name))
			report(
				"token-kind",
				m.index,
				`\`${name}\` is a ${kind} and \`${use.property}\` does not take one`,
				kindFix(name, use, catalog)
			);
		if (tokens.has(name) || declared().has(name)) continue;
		// Only names the property can take: a colour is never told it is a font.
		const like = use && catalog.kinds.size ? ofKind(use.accepts, catalog) : tokens;
		const near = GUESSES[name] ? [GUESSES[name]] : nearest(name, like);
		report(
			"unknown-token",
			m.index ?? 0,
			`\`${name}\` is not a token of the library or of this app`,
			near.length
				? `Did you mean ${near.map((n) => `\`${n}\``).join(" or ")}? \`search_tokens\` finds the others.`
				: "Use a token `search_tokens` finds, or declare the variable in the app before reading it."
		);
	}
}

type Use = NonNullable<ReturnType<typeof useAt>>;
const ofKind = (kinds: Use["accepts"], catalog: Catalog) =>
	[...catalog.kinds].filter(([, k]) => kinds.includes(k)).map(([n]) => n);

/** What to write instead of a token of the wrong kind: the declaration that takes it, or a token the property takes. */
function kindFix(name: string, { property, accepts }: Use, catalog: Catalog) {
	const size = name.replace("--ca-text-", "--ca-font-size-");
	const near =
		property === "font-size" && catalog.kinds.has(size)
			? [size]
			: nearest(name, ofKind(accepts, catalog), 2);
	const whole =
		catalog.kinds.get(name) === "font" ? `Set the whole font with \`font: var(${name})\`. ` : "";
	return `${whole}\`${property}\` takes a ${accepts.join(" or a ")}${near.length ? `, such as ${near.map((n) => `\`${n}\``).join(" or ")}` : ""}: \`search_tokens ${accepts[0]}\` lists them.`;
}

/** Where the manifest says to look when a selector names a part that is not stable. */
function partFix(name: string, catalog: Catalog) {
	const near = nearest(name, catalog.stableParts);
	if (near.length)
		return `Did you mean ${near.map((n) => `\`.${n}\``).join(" or ")}? \`list_parts\` lists the stable parts.`;
	const owner = [...catalog.stableParts]
		.filter((p) => name.startsWith(p) && /^(?:--|__|$)/.test(name.slice(p.length)))
		.sort((a, b) => b.length - a.length)[0];
	const component = owner && catalog.partOwner.get(owner);
	return component
		? `\`${component}\` documents its stable parts, variables and data attributes: read \`list_parts ${component}\` and use one, or set one of its \`--ca-*\` variables.`
		: "Select a stable part from `list_parts`, set a component `--ca-*` variable or use a `data-*` hook.";
}
