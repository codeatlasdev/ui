import { armLabel } from "./layer.ts";
import type { Cell, Pair, RunResult, Stat } from "./types.ts";

/** Mean and sample SD (n − 1); `null` SD for one value, `null` for none. */
export function stat(values: number[]): Stat | null {
	if (!values.length) return null;
	const mean = values.reduce((a, b) => a + b, 0) / values.length;
	if (values.length < 2) return { mean, sd: null };
	const v = values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1);
	return { mean, sd: Math.sqrt(v) };
}

const groupBy = <T>(rows: T[], key: (r: T) => string): Map<string, T[]> => {
	const out = new Map<string, T[]>();
	for (const r of rows) out.set(key(r), [...(out.get(key(r)) ?? []), r]);
	return out;
};

const rate = (rows: RunResult[], pick: (r: RunResult) => boolean) =>
	rows.filter(pick).length / rows.length;

/** One cell per task × arm × model. Findings are averaged over the runs that rendered; the score over all of them (0 for the rest). */
export function aggregate(results: RunResult[]): Cell[] {
	const cells: Cell[] = [];
	for (const rows of groupBy(
		results,
		(r) => `${r.task}|${armLabel(r.arm, r.variant)}|${r.model}`
	).values()) {
		const rendered = rows.filter((r) => r.rendered);
		const reviews = rows.flatMap((r) => (r.review ? [r.review] : []));
		const costs = rows.flatMap((r) => (r.usage.costUsd === undefined ? [] : [r.usage.costUsd]));
		cells.push({
			task: rows[0].task,
			arm: rows[0].arm,
			variant: rows[0].variant,
			model: rows[0].model,
			n: rows.length,
			buildRate: rate(rows, (r) => r.built),
			renderRate: rate(rows, (r) => r.rendered),
			nRendered: rendered.length,
			errors: stat(rendered.map((r) => r.errors)),
			warns: stat(rendered.map((r) => r.warns)),
			score: stat(rows.map((r) => r.score)) as Cell["score"],
			recall: stat(reviews.map((r) => r.recall)),
			introduced: stat(reviews.map((r) => r.introducedErrors + r.introducedWarns)),
			wallMs: rows.reduce((a, r) => a + r.wallMs.total, 0) / rows.length,
			costUsd: costs.length ? (stat(costs) as Stat).mean : null,
		});
	}
	return cells.sort((a, b) =>
		`${a.task}|${a.model}|${armLabel(a.arm, a.variant)}`.localeCompare(
			`${b.task}|${b.model}|${armLabel(b.arm, b.variant)}`
		)
	);
}

/** with − without for the repetitions both arms have, per task and model. */
export function pairedDifferences(results: RunResult[]): Pair[] {
	const pairs: Pair[] = [];
	for (const rows of groupBy(results, (r) => `${r.task}|${r.model}`).values()) {
		const without = new Map(rows.filter((r) => r.arm === "without").map((r) => [r.rep, r]));
		// One pairing per variant of the `with` arm (Codex has two), each against the same `without` runs.
		for (const variant of new Set(rows.filter((r) => r.arm === "with").map((r) => r.variant))) {
			const diffs: { w: RunResult; o: RunResult }[] = [];
			for (const w of rows.filter((r) => r.arm === "with" && r.variant === variant)) {
				const o = without.get(w.rep);
				if (o) diffs.push({ w, o });
			}
			if (!diffs.length) continue;
			const both = diffs.filter(({ w, o }) => w.rendered && o.rendered);
			const rv = diffs.filter(({ w, o }) => w.review && o.review);
			pairs.push({
				task: rows[0].task,
				model: rows[0].model,
				variant,
				n: diffs.length,
				score: stat(diffs.map(({ w, o }) => w.score - o.score)) as Pair["score"],
				errors: stat(both.map(({ w, o }) => w.errors - o.errors)),
				warns: stat(both.map(({ w, o }) => w.warns - o.warns)),
				recall: stat(rv.map(({ w, o }) => (w.review?.recall ?? 0) - (o.review?.recall ?? 0))),
				wins: diffs.filter(({ w, o }) => w.score > o.score).length,
				ties: diffs.filter(({ w, o }) => w.score === o.score).length,
				losses: diffs.filter(({ w, o }) => w.score < o.score).length,
			});
		}
	}
	return pairs.sort((a, b) =>
		`${a.task}|${a.model}|${a.variant ?? ""}`.localeCompare(
			`${b.task}|${b.model}|${b.variant ?? ""}`
		)
	);
}
