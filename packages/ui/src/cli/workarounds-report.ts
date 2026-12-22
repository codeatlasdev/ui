// What `codeatlas-ui workarounds` prints as text.
import type { MalformedMarker } from "./markers.ts";
import { type Found, reportMarkers, type Tracking } from "./workarounds-markers.ts";

export interface Report {
	/** The numbered markers; absent when there is none. */
	tracking?: Tracking;
	pending: Found[];
	malformed: (MalformedMarker & { file: string })[];
	offenders: { file: string; line: number; name: string }[];
}

/** The markers with the state of their issue, then the ones nothing reads, then the selectors. */
export function reportText(
	{ tracking, pending, malformed, offenders }: Report,
	log: (line: string) => void
) {
	const found = tracking || pending.length;
	if (!found && !malformed.length) log("No ca-ui-workaround markers found.");
	if (tracking) reportMarkers(tracking, log);
	if (pending.length) {
		if (tracking) log("");
		reportPending(pending, log);
	}
	if (malformed.length) {
		if (found) log("");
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
