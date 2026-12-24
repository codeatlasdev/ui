// What `migrate` prints at the end of a run: text (grouped per registry entry), `--report md` or `--report json`.
import { ACK_FILE } from "./migrate-ack.ts";
import type { Leftover } from "./migrate-scan.ts";

export interface RunSummary {
	from: number | undefined;
	to: number;
	/** Whether `--from`/`--to` was given: the per-major report and the review list need a range. */
	ranged: boolean;
	write: boolean;
	changed: string[];
	/** The codemods the run checked. */
	checked: string[];
	left: Leftover[];
	review: { id: string; note: string }[];
	/** The behaviour changes of the minors in range, as text. */
	behaviour?: string;
	/** The ids in range the project acknowledged, left out of `left` and `review`. */
	acknowledged: string[];
}

/** Places shown per entry; the rest is a count. */
const SHOWN = 3;

export const rangeLabel = (from: number | undefined, to: number) =>
	from === undefined ? `majors up to ${to}` : `${from} -> ${to}`;

const at = (u: Leftover) => `${u.file}:${u.line}`;

/** The left usages per entry, in order of first sight: `id (n): note` and the first places. */
function grouped(left: Leftover[]): string[] {
	const by = new Map<string, Leftover[]>();
	for (const u of left) by.set(u.id, [...(by.get(u.id) ?? []), u]);
	const out: string[] = [];
	for (const [id, us] of by) {
		const more = us.length > SHOWN ? `, … ${us.length - SHOWN} more` : "";
		const shown = us.slice(0, SHOWN);
		// A component the codemod left carries its own reason per usage; a registry detection shares one note.
		if (us.every((u) => u.note === us[0].note && !u.component)) {
			out.push(`  ${id} (${us.length}): ${us[0].note}`, `    ${shown.map(at).join(", ")}${more}`);
		} else {
			out.push(`  ${id} (${us.length}):`);
			for (const u of shown)
				out.push(`    ${at(u)} ${u.component ? `${u.component}: ` : ""}${u.note}`);
			if (more) out.push(`    ${more.slice(2)}`);
		}
	}
	return out;
}

/** The text a terminal gets. */
export function reportText(s: RunSummary): string[] {
	const out: string[] = [];
	const range = s.ranged ? ` --from ${s.from ?? 0} --to ${s.to}` : "";
	// Within one major there is no codemod to speak of: the changes are the answer.
	const minorOnly = s.ranged && !s.checked.length && s.behaviour;
	if (!s.changed.length && !minorOnly)
		out.push(
			s.ranged
				? `Nothing to rewrite for ${rangeLabel(s.from, s.to)}: checked ${s.checked.join(", ") || "no codemods"}.`
				: `Nothing to rewrite: checked ${s.checked.join(", ")}. Run with --from <major> --to <major> for the per-major report.`
		);
	else if (s.changed.length && !s.write)
		out.push(`${s.changed.length} file(s) would change. Re-run with --write to apply.`);
	if (s.left.length) {
		out.push(`\nleft ${s.left.length} usage${s.left.length === 1 ? "" : "s"}:`, ...grouped(s.left));
		const ids = [...new Set(s.left.map((u) => u.id))].join(",");
		out.push(`\nreviewed and nothing to change? codeatlas-ui migrate${range} --ack ${ids}`);
	}
	if (s.ranged && s.review.length) {
		out.push(`\nreview by hand (${s.review.length}), no usage found to point at:`);
		for (const m of s.review) out.push(`  ${m.id}: ${m.note}`);
		out.push(
			`\nreviewed? codeatlas-ui migrate${range} --ack ${s.review.map((m) => m.id).join(",")}`
		);
	}
	if (s.acknowledged.length)
		out.push(`\n${s.acknowledged.length} acknowledged in ${ACK_FILE}, not shown.`);
	if (s.behaviour) out.push(`\n${s.behaviour}`);
	return out;
}

export function reportMarkdown(s: RunSummary): string {
	const list = <T>(xs: T[], line: (x: T) => string) => (xs.length ? xs.map(line) : ["Nothing."]);
	return [
		`# Migration report ${rangeLabel(s.from, s.to)}`,
		"",
		`## Rewritten (${s.changed.length})`,
		"",
		...list(s.changed, (f) => `- ${f}`),
		"",
		`## Left for you (${s.left.length})`,
		"",
		...list(s.left, (u) =>
			u.component
				? `- \`${at(u)}\` ${u.component}: ${u.note} [${u.id}]`
				: `- \`${at(u)}\` ${u.id}: ${u.note}`
		),
		"",
		`## Review by hand (${s.review.length})`,
		"",
		...list(s.review, (m) => `- ${m.id}: ${m.note}`),
		...(s.acknowledged.length
			? [
					"",
					`## Acknowledged (${s.acknowledged.length})`,
					"",
					...s.acknowledged.map((id) => `- ${id}`),
				]
			: []),
		...(s.behaviour ? ["", "## Behaviour changes", "", s.behaviour] : []),
	].join("\n");
}

export function reportJson(s: RunSummary): string {
	const { from, to, write, changed, left, review, acknowledged, behaviour } = s;
	return JSON.stringify(
		{ from: from ?? null, to, write, changed, left, review, acknowledged, behaviour },
		null,
		"\t"
	);
}

/** The report in the format asked for; lines of text without one. */
export const reportLines = (summary: RunSummary, format?: "json" | "md"): string[] =>
	format === "json"
		? [reportJson(summary)]
		: format === "md"
			? [reportMarkdown(summary)]
			: reportText(summary);
