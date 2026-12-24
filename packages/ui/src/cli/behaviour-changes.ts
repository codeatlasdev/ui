// What a minor changes for an app that did nothing about it (#2836): the `behaviour` list of each release page, shipped
// in `dist/releases.json`. `migrate` and the MCP tool `get_migration` answer from here, so they answer the same.
import { readFileSync } from "node:fs";
import { SITE } from "./agent-guide.ts";
import { lineOf, relPosix } from "./paths.ts";

export interface BehaviourEntry {
	title: string;
	fix: string;
	/** A regular expression, per line, of the code the change is about. */
	detect?: string;
}

export interface BehaviourRelease extends BehaviourEntry {
	version: string;
}

export interface Range {
	/** The release the project is on (`5`, `5.0` or `5.0.0`). */
	from: string;
	/** The release it moves to; absent: the newest known. */
	to?: string;
}

/** `5`, `5.2` or `5.2.0` (a leading `v` is fine); `undefined` for anything else. */
export function parseVersion(text: string): number[] | undefined {
	const m = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-[\w.]+)?$/.exec(text.trim());
	return m
		? m
				.slice(1)
				.filter((p) => p !== undefined)
				.map(Number)
		: undefined;
}

/** `v` against a bound that may name only a major or a minor: a part the bound lacks reads as `open`. */
function compare(v: number[], bound: number[], open: number): number {
	for (let i = 0; i < 3; i++) {
		const d = (v[i] ?? 0) - (bound[i] ?? open);
		if (d) return d;
	}
	return 0;
}

/**
 * The behaviour changes of the minors and patches in (from, to], oldest first. A major (`x.0.0`) is the migration
 * registry's. `from: "5"` is 5.0.0; `to: "5"` is the newest 5.x.
 */
export function behaviourBetween(
	releases: Readonly<Record<string, readonly BehaviourEntry[]>>,
	{ from, to }: Range
): BehaviourRelease[] {
	const low = parseVersion(from) ?? [0];
	const high = to === undefined ? undefined : parseVersion(to);
	return Object.entries(releases)
		.map(([version, entries]) => ({ version, parts: parseVersion(version) ?? [0], entries }))
		.filter(
			({ parts }) =>
				(parts[1] || parts[2]) &&
				compare(parts, low, 0) > 0 &&
				(!high || compare(parts, high, Number.MAX_SAFE_INTEGER) <= 0)
		)
		.sort((a, b) => compare(a.parts, b.parts, 0))
		.flatMap(({ version, entries }) => entries.map((e) => ({ ...e, version })));
}

/** Places shown per change; the rest is a count. */
const SHOWN = 3;

/** `file:line` of the lines each change's `detect` finds, by title. */
export function placesOf(
	changes: readonly BehaviourRelease[],
	files: readonly string[],
	cwd: string
): Map<string, string[]> {
	const found = new Map<string, string[]>();
	const wanted = changes.flatMap((c) => (c.detect ? [{ c, re: new RegExp(c.detect, "g") }] : []));
	if (!wanted.length) return found;
	for (const file of files) {
		const src = readFileSync(file, "utf8");
		for (const { c, re } of wanted)
			for (const m of src.matchAll(re))
				found.set(c.title, [
					...(found.get(c.title) ?? []),
					`${relPosix(cwd, file)}:${lineOf(src, m.index)}`,
				]);
	}
	return found;
}

/** The answer both `migrate` and `get_migration` give: one line per change with what to do, short enough to read whole. */
export function behaviourText(
	changes: readonly BehaviourRelease[],
	{ from, to }: Required<Range>,
	places: ReadonlyMap<string, readonly string[]> = new Map()
): string {
	if (!changes.length)
		return `No behaviour change between ${from} and ${to}. Release pages: ${SITE}/changelog/`;
	const at = (title: string) => {
		const list = places.get(title);
		if (!list) return "";
		const more = list.length > SHOWN ? `, … ${list.length - SHOWN} more` : "";
		return `\n  ${list.slice(0, SHOWN).join(", ")}${more}`;
	};
	return [
		`Behaviour changes ${from} -> ${to} (${changes.length}); nothing is rewritten, check each:`,
		...changes.map((c) => `- ${c.version} ${c.title}. ${c.fix}${at(c.title)}`),
	].join("\n");
}
