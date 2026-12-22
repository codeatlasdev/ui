// What `codeatlas-ui workarounds` asks GitHub and prints as text.
import type { MalformedMarker, Marker } from "./markers.ts";

export interface Found extends Marker {
	file: string;
}

/** `not found`: the API answered 404. `unknown`: offline or rate limited. `invalid`: `#0`, never asked. */
type IssueState = "open" | "closed" | "not found" | "unknown" | "invalid";

const API = "https://api.github.com/repos/codeatlasdev/ui/issues";

async function state(issue: number, f: typeof fetch): Promise<IssueState> {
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

export interface Report {
	numbered: Found[];
	pending: Found[];
	malformed: (MalformedMarker & { file: string })[];
	offenders: { file: string; line: number; name: string }[];
}

/** The markers with the state of their issue, then the ones nothing reads, then the selectors. */
export async function reportText(
	{ numbered, pending, malformed, offenders }: Report,
	f: typeof fetch,
	log: (line: string) => void
) {
	const found = [...numbered, ...pending];
	if (!found.length && !malformed.length) log("No ca-ui-workaround markers found.");
	if (numbered.length) await reportMarkers(numbered, f, log);
	if (pending.length) {
		if (numbered.length) log("");
		reportPending(pending, log);
	}
	if (malformed.length) {
		if (found.length) log("");
		for (const m of malformed) log(`${m.file}:${m.line}  marker-format  write: ${m.fix}`);
		log(
			`${malformed.length} marker${malformed.length === 1 ? "" : "s"} in a shape nothing reads: they excuse no line and are not tracked.`
		);
	}

	if (offenders.length) {
		log("");
		for (const o of offenders)
			log(`${o.file}:${o.line}  .${o.name}  not a stable part of @codeatlasdev/ui`);
		log(
			`${offenders.length} selector${offenders.length === 1 ? "" : "s"} target a part the library may rename in any release. Use a documented part, variable or data attribute (get_component / list_parts), or mark the line with ca-ui-workaround(#n) after opening the issue (ca-ui-workaround(pending: reason) until it exists).`
		);
	}
}

/** Pending markers: a warning, listed apart, with what to do next. */
export function reportPending(pending: Found[], log: (line: string) => void) {
	log("Pending (no issue yet): open the issue, then replace pending: with its number.");
	const w = Math.max(...pending.map((m) => `${m.file}:${m.line}`.length));
	for (const m of pending) log(`${`${m.file}:${m.line}`.padEnd(w)}  ${m.reason}`);
	log(
		`${pending.length} pending marker${pending.length === 1 ? "" : "s"}. Never borrow another issue's number: a closed one tells you to remove a workaround that still holds.`
	);
}

/** The state of each issue the numbered markers name, asked once per issue. */
export async function statesOf(found: Found[], f: typeof fetch): Promise<Map<number, IssueState>> {
	const ids = [...new Set(found.map((m) => m.issue as number))];
	return new Map(await Promise.all(ids.map(async (id) => [id, await state(id, f)] as const)));
}

async function reportMarkers(found: Found[], f: typeof fetch, log: (line: string) => void) {
	const states = await statesOf(found, f);

	const rows = found.map((m) => [
		`${m.file}:${m.line}`,
		`#${m.issue}`,
		states.get(m.issue as number) ?? "unknown",
		m.reason,
	]);
	const w = [0, 1, 2].map((c) => Math.max(...rows.map((r) => r[c].length)));
	for (const r of rows)
		log(`${r[0].padEnd(w[0])}  ${r[1].padEnd(w[1])}  ${r[2].padEnd(w[2])}  ${r[3]}`);

	const count = (s: IssueState) => found.filter((m) => states.get(m.issue as number) === s).length;
	const [closed, unknown, missing, invalid] = [
		count("closed"),
		count("unknown"),
		count("not found"),
		count("invalid"),
	];
	const plural = (n: number) => (n === 1 ? "" : "s");
	log("");
	log(`${found.length} workaround${plural(found.length)}, ${closed} closed.`);
	if (closed)
		log(
			"A closed issue means the library fixed it: update @codeatlasdev/ui, then remove the workaround and its marker."
		);
	if (missing)
		log(
			`${missing} marker${plural(missing)} point at an issue that does not exist: fix the number.`
		);
	if (invalid)
		log(
			`${invalid} marker${plural(invalid)} with an invalid number (#0): write ca-ui-workaround(pending: reason) until the issue exists.`
		);
	if (unknown)
		log(`${unknown} marker${plural(unknown)} with unknown state (offline or rate limited).`);
}
