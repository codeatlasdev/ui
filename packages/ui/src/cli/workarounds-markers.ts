// The numbered markers of `codeatlas-ui workarounds`: the state GitHub gives each issue, the release that has its fix
// and what its notes say to use instead (#2233).
import { type Fixes, fixesOf, type Releases } from "./issue-fixes.ts";
import type { Marker } from "./markers.ts";

export interface Found extends Marker {
	file: string;
}

/** `not found`: the API answered 404. `unknown`: offline or rate limited. `invalid`: `#0`, never asked. */
type IssueState = "open" | "closed" | "not found" | "unknown" | "invalid";

/** A numbered marker with what is known of its issue. */
export interface Tracked extends Found {
	issue: number;
	state: IssueState;
	/** The release that has the fix; none when no note cites the issue. */
	releasedIn?: string;
	notes: string[];
}

export interface Tracking {
	markers: Tracked[];
	fixes: Fixes;
	/** The version the app has. */
	installed?: string;
}

const API = "https://api.github.com/repos/codeatlasdev/ui/issues";

async function stateOf(issue: number, f: typeof fetch): Promise<IssueState> {
	// `#0` (a placeholder) is never an issue: asking would report "unknown", or worse another issue's state.
	if (!(issue > 0)) return "invalid";
	try {
		const res = await f(`${API}/${issue}`, { headers: { accept: "application/vnd.github+json" } });
		if (res.status === 404) return "not found";
		if (!res.ok) return "unknown";
		const data: unknown = await res.json();
		const s = data && typeof data === "object" && "state" in data ? data.state : undefined;
		return s === "closed" ? "closed" : s === "open" ? "open" : "unknown";
	} catch {
		return "unknown";
	}
}

/** Each marker with the state of its issue, asked once per issue, and the release that has the fix. */
export async function track(
	found: readonly (Found & { issue: number })[],
	releases: Releases,
	installed: string | undefined,
	f: typeof fetch
): Promise<Tracking> {
	const ids = [...new Set(found.map((m) => m.issue))];
	const states = new Map(
		await Promise.all(ids.map(async (id) => [id, await stateOf(id, f)] as const))
	);
	// An open issue, or a number that is none, has no fix to look for.
	const fixes = await fixesOf(
		ids.filter((id) => ["closed", "unknown"].includes(states.get(id) ?? "")),
		releases,
		f
	);
	const markers = found.map((m) => ({
		...m,
		state: states.get(m.issue) ?? "unknown",
		notes: [],
		...fixes.found.get(m.issue),
	}));
	return { markers, fixes, installed };
}

/** Whether `version` came out after the one the app has. */
const isAhead = (version: string, { fixes, installed }: Tracking) =>
	installed !== undefined &&
	fixes.versions.includes(installed) &&
	fixes.versions.indexOf(version) < fixes.versions.indexOf(installed);

/** The markers `version` makes unnecessary: their fix is in it or in an earlier one. */
export const closedIn = (version: string, { markers, fixes }: Tracking): Tracked[] =>
	markers.filter(
		(m) => m.releasedIn && fixes.versions.indexOf(m.releasedIn) >= fixes.versions.indexOf(version)
	);

function status(m: Tracked, tracking: Tracking): string {
	if (m.releasedIn)
		return isAhead(m.releasedIn, tracking)
			? `${m.state}, fixed in ${m.releasedIn}, you have ${tracking.installed}`
			: `${m.state}, in ${m.releasedIn}`;
	return m.state === "closed" && tracking.fixes.complete
		? "closed, in no release note yet"
		: m.state;
}

const plural = (n: number) => (n === 1 ? "" : "s");

/** One line per marker, then what each release says of the issue, then what to do. */
export function reportMarkers(tracking: Tracking, log: (line: string) => void) {
	const { markers, fixes } = tracking;
	const rows = markers.map((m) => [
		`${m.file}:${m.line}`,
		`#${m.issue}`,
		status(m, tracking),
		m.reason,
	]);
	const w = [0, 1, 2].map((c) => Math.max(...rows.map((r) => r[c].length)));
	for (const r of rows)
		log(`${r[0].padEnd(w[0])}  ${r[1].padEnd(w[1])}  ${r[2].padEnd(w[2])}  ${r[3]}`);

	const fixed = new Map(markers.filter((m) => m.releasedIn).map((m) => [m.issue, m]));
	if (fixed.size) log("\nWhat the release notes say:");
	for (const m of fixed.values()) {
		log(`#${m.issue} in ${m.releasedIn}`);
		for (const note of m.notes) log(`  ${note}`);
	}

	const count = (s: IssueState) => markers.filter((m) => m.state === s).length;
	const closed = count("closed");
	log("");
	log(`${markers.length} workaround${plural(markers.length)}, ${closed} closed.`);
	const ahead = markers.filter((m) => m.releasedIn && isAhead(m.releasedIn, tracking));
	const now = markers.filter((m) => m.releasedIn && !ahead.includes(m)).length;
	const update = fixes.versions.find((v) => ahead.some((m) => m.releasedIn === v));
	if (now || ahead.length)
		log(
			`${[now && `${now} can go now`, ahead.length && `${ahead.length} after an update to ${update}`].filter(Boolean).join(", ")}: use what the notes say, then remove the workaround and its marker.`
		);
	const unreleased = markers.filter((m) => m.state === "closed" && !m.releasedIn).length;
	if (unreleased)
		log(
			fixes.complete
				? `${unreleased} closed with no release note: not released yet, or closed without a change (read the issue).`
				: `${unreleased} closed, but the releases after ${fixes.versions[0] ?? "this one"} could not be read (offline).`
		);
	const missing = count("not found");
	if (missing)
		log(
			`${missing} marker${plural(missing)} point at an issue that does not exist: fix the number.`
		);
	const invalid = count("invalid");
	if (invalid)
		log(
			`${invalid} marker${plural(invalid)} with an invalid number (#0): write ca-ui-workaround(pending: reason) until the issue exists.`
		);
	const unknown = count("unknown");
	if (unknown)
		log(`${unknown} marker${plural(unknown)} with unknown state (offline or rate limited).`);
}
