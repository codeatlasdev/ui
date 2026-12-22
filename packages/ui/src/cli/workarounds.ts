/**
 * `codeatlas-ui workarounds`: lists the `ca-ui-workaround(#n)` markers an agent left in the code, whether the issue
 * behind each one is closed, which release has the fix and what to use instead (#2233), then the `.ca-*` selectors
 * in app CSS that target a part the library does not document as stable (`dist/parts.json`, #381).
 * A workaround written before its issue exists is marked `ca-ui-workaround(pending: reason)` (or
 * `pendente:`): it excuses the selector like a numbered one and is listed apart until the number replaces it
 * (#1081). Read-only; offline-safe. Exit code is 0 unless `--strict` finds such a selector or a pending marker.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { PartsData } from "../lib/testing/parts.ts";
import { installedVersion, type Releases } from "./issue-fixes.ts";
import { findMarkers, type MalformedMarker, malformedMarkers } from "./markers.ts";
import { isHiddenOrVendor, relPosix, walkFiles } from "./paths.ts";
import { closedIn, type Found, reportMarkers, track } from "./workarounds-markers.ts";
import { reportPending, reportText } from "./workarounds-report.ts";
import { STYLE_FILE, scanSelectors } from "./workarounds-selectors.ts";

export interface WorkaroundsOptions {
	cwd?: string;
	fetch?: typeof fetch;
	log?: (line: string) => void;
	err?: (line: string) => void;
	/** Stable/internal parts of the installed library; without it the selector scan is skipped. */
	parts?: PartsData;
	/** Exit 1 when a selector targets a part that is not documented as stable, or a marker is pending or malformed. */
	strict?: boolean;
	/** Only list the pending markers (`--pending`), without asking the API anything. */
	pendingOnly?: boolean;
	/** `dist/releases.json` of this package: the notes that answer offline. */
	releases?: Releases;
	/** Only the markers this version makes unnecessary (`--closed-in 5.2.0`, #2193). */
	closedIn?: string;
	/** Print `{ installed, markers, malformed, selectors }` instead of lines; `--pending` leaves the last two out. */
	json?: boolean;
}

const SOURCE = /\.(svelte|ts|js|astro|mdx|css)$/;

const collect = (path: string): string[] =>
	walkFiles(path, {
		skip: isHiddenOrVendor,
		test: (name) => SOURCE.test(name) || STYLE_FILE.test(name),
	});

/**
 * Resolves to 0 (a report), or 1 when `strict` and a selector targets a part that is not stable, or a marker is
 * still pending or malformed (a change does not ship with a workaround nobody filed, or nobody can see).
 */
export async function runWorkarounds(
	targets: string[],
	opts: WorkaroundsOptions = {}
): Promise<number> {
	const { cwd = process.cwd(), fetch: f = fetch, log = console.log, err = console.error } = opts;
	const files = [...new Set(targets.flatMap((t) => collect(resolve(cwd, t))))];
	const found: Found[] = [];
	const malformed: (MalformedMarker & { file: string })[] = [];
	for (const path of files) {
		const src = readFileSync(path, "utf8");
		const file = relPosix(cwd, path);
		for (const m of findMarkers(src)) found.push({ ...m, file });
		for (const m of malformedMarkers(src)) malformed.push({ ...m, file });
	}
	const numbered = found.filter((m): m is Found & { issue: number } => m.issue !== null);
	const pending = found.filter((m) => m.issue === null);

	const offenders = opts.parts && !opts.pendingOnly ? scanSelectors(files, opts.parts, cwd) : [];
	const installed = installedVersion(cwd);
	const releases = opts.releases ?? { versions: [], releases: {} };
	const tracking =
		numbered.length && !opts.pendingOnly
			? await track(numbered, releases, installed, f)
			: undefined;
	if (opts.closedIn) {
		const versions = tracking?.fixes.versions ?? [];
		if (tracking && !versions.includes(opts.closedIn)) {
			err(`no release ${opts.closedIn} (${versions.slice(0, 5).join(", ")}, …)`);
			return 1;
		}
		const markers = tracking ? closedIn(opts.closedIn, tracking) : [];
		if (opts.json) log(JSON.stringify({ installed, markers }, null, 2));
		else if (tracking && markers.length) reportMarkers({ ...tracking, markers }, log);
		else log(`No marker has its fix in ${opts.closedIn} or before.`);
		return 0;
	}
	if (opts.json) {
		const tracked = tracking?.markers.values();
		const markers = (opts.pendingOnly ? pending : found).map((m) =>
			m.issue === null ? { ...m, state: "pending" } : tracked?.next().value
		);
		const rest = opts.pendingOnly ? {} : { malformed, selectors: offenders };
		log(JSON.stringify({ installed, markers, ...rest }, null, 2));
	} else if (opts.pendingOnly) {
		if (pending.length) reportPending(pending, log);
		else log("No pending ca-ui-workaround markers.");
	} else reportText({ tracking, pending, malformed, offenders }, log);
	const failing = pending.length || (!opts.pendingOnly && (offenders.length || malformed.length));
	return opts.strict && failing ? 1 : 0;
}
