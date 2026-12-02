import { aggregate } from "./aggregate.ts";
import { armLabel } from "./layer.ts";
import type { Cell, Report } from "./types.ts";

// `--compare old.json new.json`: the gate of ADR 0004 §5. Only the `with` arm moves when a skill changes; the
// `without` arm is the noise reference. A difference counts when it is larger than the noise of the two samples.

export const SCORE_DROP = 10;
export const RECALL_DROP = 0.2;
export const GATE_REPS = 5;
export const GATE_MODELS = 2;

export interface CompareRow {
	task: string;
	model: string;
	/** `with` or, for Codex, `with (hooks trusted)` / `with (hooks untrusted)`: compared apart. */
	arm: string;
	oldScore: number;
	newScore: number;
	delta: number;
	verdict: "better" | "same" | "worse";
	why: string;
}

export interface Comparison {
	verdict: "better" | "same" | "worse";
	/** `pass` needs ≥ 2 models, ≥ 5 repetitions in every compared cell and nothing worse. */
	gate: "pass" | "fail" | "inconclusive";
	rows: CompareRow[];
	notes: string[];
}

const cellsOf = (r: Report): Cell[] => aggregate(r.results).filter((c) => c.arm === "with");
const keyOf = (c: Cell) => `${c.task}|${c.model}|${armLabel(c.arm, c.variant)}`;
const variance = (sd: number | null) => (sd ?? 0) ** 2;

export function compareReports(old: Report, next: Report): Comparison {
	const oldCells = new Map(cellsOf(old).map((c) => [keyOf(c), c]));
	const rows: CompareRow[] = [];
	const notes: string[] = [];
	let minN = Number.POSITIVE_INFINITY;
	const models = new Set<string>();
	for (const n of cellsOf(next)) {
		const o = oldCells.get(keyOf(n));
		if (!o) continue;
		minN = Math.min(minN, o.n, n.n);
		models.add(n.model);
		const delta = n.score.mean - o.score.mean;
		const se = Math.sqrt(variance(o.score.sd) / o.n + variance(n.score.sd) / n.n);
		const reasons: string[] = [];
		let verdict: CompareRow["verdict"] = "same";
		if (n.renderRate < o.renderRate) {
			verdict = "worse";
			reasons.push(`render rate ${pct(o.renderRate)} → ${pct(n.renderRate)}`);
		}
		if (o.recall && n.recall && n.recall.mean - o.recall.mean <= -RECALL_DROP) {
			verdict = "worse";
			reasons.push(`recall ${o.recall.mean.toFixed(2)} → ${n.recall.mean.toFixed(2)}`);
		}
		if (delta <= -SCORE_DROP && -delta > se) {
			verdict = "worse";
			reasons.push(`score ${delta.toFixed(1)}`);
		} else if (verdict === "same" && delta >= SCORE_DROP && delta > se) {
			verdict = "better";
			reasons.push(`score +${delta.toFixed(1)}`);
		}
		rows.push({
			task: n.task,
			model: n.model,
			arm: armLabel(n.arm, n.variant),
			oldScore: o.score.mean,
			newScore: n.score.mean,
			delta,
			verdict,
			why: reasons.join("; ") || "inside the noise",
		});
	}
	if (!rows.length)
		notes.push("no task and model in common with an arm `with`: nothing to compare");
	const verdict = rows.some((r) => r.verdict === "worse")
		? "worse"
		: rows.some((r) => r.verdict === "better")
			? "better"
			: "same";
	let gate: Comparison["gate"] = verdict === "worse" ? "fail" : "pass";
	if (gate === "pass" && (!rows.length || minN < GATE_REPS || models.size < GATE_MODELS)) {
		gate = "inconclusive";
		notes.push(
			`inconclusive for the gate: it needs ${GATE_MODELS} models and ${GATE_REPS} repetitions per cell (have ${models.size} and ${rows.length ? minN : 0})`
		);
	}
	return { verdict, gate, rows, notes };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function renderComparison(c: Comparison): string {
	const lines = [
		`${c.verdict.toUpperCase()} (gate: ${c.gate})`,
		"",
		"| task | model | arm | old | new | delta | verdict | why |",
		"|---|---|---|---|---|---|---|---|",
		...c.rows.map(
			(r) =>
				`| ${r.task} | ${r.model} | ${r.arm} | ${r.oldScore.toFixed(1)} | ${r.newScore.toFixed(1)} | ${r.delta >= 0 ? "+" : ""}${r.delta.toFixed(1)} | ${r.verdict} | ${r.why} |`
		),
		...c.notes.map((n) => `\n${n}`),
	];
	return lines.join("\n");
}
