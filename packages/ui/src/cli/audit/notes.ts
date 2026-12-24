import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Capture, RouteReport } from "./types.ts";

/** What the reader must know about a route beside its findings, one line each, in every format. */
export const notesOf = (r: RouteReport) => r.notes.map((n) => `  note: ${n}`);

const UNMEASURED = " texts not measured by contrast-text: ";

export const unmeasuredNote = (n: number) =>
	`${n}${UNMEASURED}over a background image, a gradient, a video, a canvas or a backdrop-filter`;

/** The notes of a route with one unmeasured line, the largest count of its visits, and `more` at the end. */
export function oneUnmeasured(notes: readonly string[], more?: string): string[] {
	const counts = notes.filter((n) => n.includes(UNMEASURED)).map((n) => Number.parseInt(n, 10));
	return [
		...notes.filter((n) => !n.includes(UNMEASURED)),
		...(counts.length ? [unmeasuredNote(Math.max(...counts))] : []),
		...(more ? [more] : []),
	];
}

/**
 * A note when the page looks the same in every scheme at every width: an app that keeps its scheme outside the
 * library, or that has only one, is measured twice and must not read as judged in both (#2283).
 */
export function sameLook(captures: readonly Capture[]): string | undefined {
	const schemes = [...new Set(captures.map((c) => c.scheme))];
	if (schemes.length < 2) return undefined;
	const first = new Map<string, Buffer>();
	for (const c of captures) {
		const shot = readFileSync(c.top);
		// The folder is the engine when two run: each is compared with itself.
		const at = `${dirname(c.top)} ${c.viewport}`;
		const other = first.get(at);
		if (!other) first.set(at, shot);
		else if (!other.equals(shot)) return undefined;
	}
	return `${schemes.join(" and ")} look the same: the page did not change scheme, so only one was judged. If it has one scheme, name it with --schemes; if not, audit the other as a state`;
}
