/** The verdicts and words of the size budget (`size-limit.ts`), without bundling (tests: tooling/size-report.test.ts). */
import { kb } from "./size-format.ts";

/** Room a new or lowered limit leaves for ordinary changes: 5% of our own bytes. */
export const HEADROOM = 1.05;

export interface Row {
	name: string;
	/** Gzip bytes. */
	size: number;
	/** Absent for an entry nobody recorded yet. */
	limit?: number;
	/** The modules that weigh most in the bundle, minified bytes. */
	top: { module: string; bytes: number }[];
}

export const target = (size: number) => Math.ceil(size * HEADROOM);
export const over = (r: Row) => r.limit === undefined || r.size > r.limit;

/** The limits after `--update` (`init` records every entry afresh). An entry that no longer exists is dropped. */
export function nextLimits(rows: Row[], mode: "update" | "init"): Record<string, number> {
	return Object.fromEntries(
		rows.map((r) => [
			r.name,
			mode === "init" || r.limit === undefined ? target(r.size) : Math.min(r.limit, target(r.size)),
		])
	);
}

/** One line per entry; one over budget says by how much, what weighs in it and what to do. */
export function line(r: Row): string {
	if (r.limit === undefined)
		return `NEW    ${r.name}: ${r.size} B, no limit recorded: run \`bun run --cwd packages/ui size:update\``;
	if (!over(r)) {
		const free = r.limit - r.size;
		return `ok     ${r.name}: ${kb(r.size)} of ${kb(r.limit)} (${free} B free)`;
	}
	const heavy = r.top.map((t) => `           ${String(t.bytes).padStart(7)} B  ${t.module}`);
	return [
		`FAIL   ${r.name}: ${r.size} B, ${r.size - r.limit} B over the limit of ${r.limit} B`,
		...(heavy.length ? ["         heaviest modules (minified):", ...heavy] : []),
		"         make it smaller, or move the new code to a subpath of its own (size-entries.ts).",
		`         Raising it is the owner's call: "${r.name}": ${target(r.size)} in size-limit.json, with the reason in the commit.`,
	].join("\n");
}
