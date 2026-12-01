// Where a component sends the attributes it does not own (`...rest`, #1066): the wording and which components a page
// describes. The map of targets comes from the caller (`rests.ts` in the site, the source scan in the unit test).
import { restLine } from "../../../packages/ui/scripts/manifest/rest";

export type Rests = ReadonlyMap<string, readonly string[]>;

/** The docs line as HTML: the tag names are code. They are tag names, so escaping `<` is all the HTML needs. */
export const restHtml = (targets: readonly string[]): string =>
	restLine(targets).replace(
		/`([^`]+)`/g,
		(_, tag: string) => `<code>${tag.replace(/</g, "&lt;")}</code>`
	);

/** Components a `<Props>` table of the page describes: `for="A, B"`, else the component the title names, else the page's. */
export function describedBy(attrs: string, pathname: string, rests: Rests): string[] {
	const forNames = attrs.match(/\bfor="([^"]*)"/)?.[1];
	if (forNames) return forNames.split(",").map((n) => n.trim());
	const title = attrs.match(/title="([^"]*)"/)?.[1] ?? "Props";
	const titled = title
		.replace(/\s+props$/i, "")
		.replace(/\(.*$/, "")
		.trim();
	const page = (pathname.split("/").filter(Boolean).pop() ?? "").replace(
		/(^|-)(\w)/g,
		(_, __, c: string) => c.toUpperCase()
	);
	return [rests.has(titled) ? titled : page];
}

/**
 * Components the page's text uses (`<Row>` in a code block) that forward attributes and that no `<Props>` table of the
 * page names: the page says where their attributes go in a closing section, so every page that shows a component says it.
 */
export function uncoveredRest(body: string, pathname: string, rests: Rests): string[] {
	const covered = new Set<string>();
	for (const m of body.matchAll(/<Props\b([\s\S]*?)rows=\{\[/g))
		for (const n of describedBy(m[1], pathname, rests)) covered.add(n);
	const used = new Set([...body.matchAll(/<([A-Z][A-Za-z0-9]*)[\s/>]/g)].map((m) => m[1]));
	return [...used].filter((n) => rests.has(n) && !covered.has(n)).sort();
}
