import { readFileSync } from "node:fs";
import type { Capture, RouteReport } from "./types.ts";

/** What the reader must know about a route beside its findings, one line each, in every format. */
export const notesOf = (r: RouteReport) => r.notes.map((n) => `  note: ${n}`);

/**
 * A note when the page looks the same in every scheme at every width: an app that keeps its scheme outside the
 * library, or that has only one, is measured twice and must not read as judged in both (#2283).
 */
export function sameLook(captures: readonly Capture[]): string | undefined {
	const schemes = [...new Set(captures.map((c) => c.scheme))];
	if (schemes.length < 2) return undefined;
	const first = new Map<number, Buffer>();
	for (const c of captures) {
		const shot = readFileSync(c.top);
		const other = first.get(c.viewport);
		if (!other) first.set(c.viewport, shot);
		else if (!other.equals(shot)) return undefined;
	}
	return `${schemes.join(" and ")} look the same: the page did not change scheme, so only one was judged. If it has one scheme, name it with --schemes; if not, audit the other as a state`;
}
