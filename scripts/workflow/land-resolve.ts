/** The conflicts a land may solve itself: the ones with one right answer. */
import { isGenerated } from "../lib/generated-paths.ts";

export type Resolution = "generated" | "ratchet" | "catalog";

export function resolutionOf(path: string): Resolution | undefined {
	if (isGenerated(path)) return "generated";
	// main's ceilings win: `regenerate` lowers them again, and never raises one.
	if (/^scripts\/lint\/[a-z]+-ratchet\.json$/.test(path)) return "ratchet";
	if (/^site\/src\/demos\/catalog(-\d+)?\.ts$/.test(path)) return "catalog";
}

const ROW = /^\t\{ id: "(\d+)"/;

/**
 * The demo catalog when the commit only added rows: main's file with those rows after its last one. Undefined when
 * the commit changed or removed anything else, or two demos would share an id: a person decides then.
 */
export function mergeCatalog(base: string, main: string, commit: string): string | undefined {
	const split = (text: string) => text.trimEnd().split("\n");
	const [old, ours, theirs] = [base, main, commit].map(split);
	const other = (all: string[]) => all.filter((l) => !ROW.test(l)).join("\n");
	const kept = new Set(theirs);
	if (other(old) !== other(theirs) || old.some((l) => ROW.test(l) && !kept.has(l))) return;
	const had = new Set([...old, ...ours]);
	const added = theirs.filter((l) => ROW.test(l) && !had.has(l));
	const last = ours.findLastIndex((l) => ROW.test(l));
	if (last < 0) return;
	const merged = [...ours.slice(0, last + 1), ...added, ...ours.slice(last + 1)];
	const ids = merged.flatMap((l) => ROW.exec(l)?.[1] ?? []);
	if (new Set(ids).size === ids.length) return `${merged.join("\n")}\n`;
}
