import { describe, expect, it } from "bun:test";
import { aggregate, pairedDifferences, stat } from "../../../../tools/skill-eval/aggregate.ts";
import { compareReports, renderComparison } from "../../../../tools/skill-eval/compare.ts";
import { finding, reportOf, review, run } from "./skill-eval-fixtures.ts";

describe("stat", () => {
	it("is the mean and the sample SD", () => {
		expect(stat([2, 4, 6])).toEqual({ mean: 4, sd: 2 });
	});
	it("has no SD for one value and no stat for none", () => {
		expect(stat([5])).toEqual({ mean: 5, sd: null });
		expect(stat([])).toBeNull();
	});
});

describe("aggregate", () => {
	const e = (n: number) => Array.from({ length: n }, (_, i) => finding({ line: i + 1 }));

	it("makes one cell per task, arm and model with n, rates and stats", () => {
		const results = [
			run({ findings: e(2), score: 80 }),
			run({ findings: e(4), score: 60, rep: 2 }),
			run({ built: true, rendered: false, status: "render-failed", score: 0, rep: 3 }),
			run({ arm: "with", findings: e(1), score: 90 }),
		];
		const cells = aggregate(results);
		expect(cells).toHaveLength(2);
		const without = cells.find((c) => c.arm === "without");
		expect(without?.n).toBe(3);
		expect(without?.renderRate).toBeCloseTo(2 / 3, 5);
		expect(without?.buildRate).toBe(1);
		expect(without?.errors).toEqual({ mean: 3, sd: Math.SQRT2 });
		expect(without?.nRendered).toBe(2);
		expect(without?.score.mean).toBeCloseTo(140 / 3, 5);
	});

	it("keeps the answer-key columns for review runs only", () => {
		const cells = aggregate([
			run({
				task: "review-a",
				kind: "review",
				review: review({ recall: 0.5, introducedErrors: 1 }),
			}),
			run({
				task: "review-a",
				kind: "review",
				review: review({ recall: 1, introducedErrors: 0 }),
				rep: 2,
			}),
			run({ task: "build-list" }),
		]);
		expect(cells.find((c) => c.task === "review-a")?.recall).toEqual({
			mean: 0.75,
			sd: expect.any(Number),
		});
		expect(cells.find((c) => c.task === "build-list")?.recall).toBeNull();
	});

	it("sums nothing it cannot know: no cost means null", () => {
		expect(aggregate([run()])[0].costUsd).toBeNull();
		expect(
			aggregate([run({ usage: { costUsd: 0.5 } }), run({ usage: { costUsd: 0.25 }, rep: 2 })])[0]
				.costUsd
		).toBe(0.375);
	});
});

describe("paired differences", () => {
	it("subtracts without from with, by task, model and rep", () => {
		const results = [
			run({ rep: 1, score: 50, findings: [finding(), finding({ line: 2 })] }),
			run({ rep: 2, score: 70 }),
			run({ rep: 1, arm: "with", score: 90 }),
			run({ rep: 2, arm: "with", score: 60 }),
			run({ rep: 3, arm: "with", score: 10 }),
		];
		const [p] = pairedDifferences(results);
		expect(p.n).toBe(2);
		expect(p.score.mean).toBe(15);
		expect(p.wins).toBe(1);
		expect(p.losses).toBe(1);
		expect(p.ties).toBe(0);
		expect(p.errors?.mean).toBe(-1);
	});

	it("leaves out of the findings difference a pair with a screen that did not render", () => {
		const results = [
			run({ score: 0, rendered: false, built: false, status: "build-failed" }),
			run({ arm: "with", findings: [finding()], score: 90 }),
		];
		const [p] = pairedDifferences(results);
		expect(p.score.mean).toBe(90);
		expect(p.errors).toBeNull();
	});

	it("does not pair across models or tasks", () => {
		const results = [
			run({ model: "claude:sonnet" }),
			run({ model: "codex:x", arm: "with" }),
			run({ task: "build-form", arm: "with" }),
		];
		expect(pairedDifferences(results)).toEqual([]);
	});
});

describe("compare (the ADR gate)", () => {
	const set = (score: number, n = 5, over: Parameters<typeof run>[0] = {}) =>
		Array.from({ length: n }, (_, i) =>
			run({ arm: "with", rep: i + 1, score: score + (i % 2), ...over })
		);

	it("is worse when a task's mean score drops past the noise", () => {
		const c = compareReports(reportOf(set(90)), reportOf(set(60)));
		expect(c.verdict).toBe("worse");
		expect(c.rows[0].delta).toBeCloseTo(-30, 5);
		expect(c.gate).toBe("fail");
	});

	it("is the same inside the noise and better past it", () => {
		expect(compareReports(reportOf(set(90)), reportOf(set(88))).verdict).toBe("same");
		expect(compareReports(reportOf(set(60)), reportOf(set(90))).verdict).toBe("better");
	});

	it("is worse when a screen that always rendered stops rendering, whatever the score", () => {
		const next = [
			...set(90, 4),
			run({ arm: "with", rep: 5, rendered: false, built: false, score: 0, status: "build-failed" }),
		];
		const c = compareReports(reportOf(set(90)), reportOf(next));
		expect(c.verdict).toBe("worse");
		expect(c.rows[0].why).toContain("render");
	});

	it("is worse when a review finds fewer seeded defects", () => {
		const rv = (recall: number) =>
			Array.from({ length: 5 }, (_, i) =>
				run({
					arm: "with",
					task: "review-a",
					kind: "review",
					rep: i + 1,
					score: 80,
					review: review({ recall }),
				})
			);
		const c = compareReports(reportOf(rv(1)), reportOf(rv(0.5)));
		expect(c.verdict).toBe("worse");
		expect(c.rows[0].why).toContain("recall");
	});

	it("is inconclusive below 5 repetitions: a pass cannot be claimed", () => {
		const c = compareReports(reportOf(set(90, 2)), reportOf(set(90, 2)));
		expect(c.verdict).toBe("same");
		expect(c.gate).toBe("inconclusive");
	});

	it("passes only with two models and five repetitions each, and nothing worse", () => {
		const two = (score: number) => [...set(score, 5), ...set(score, 5, { model: "codex:x" })];
		const c = compareReports(reportOf(two(90)), reportOf(two(90)));
		expect(c.verdict).toBe("same");
		expect(c.gate).toBe("pass");
	});

	it("compares the with arm only and says so when no cell is shared", () => {
		const c = compareReports(
			reportOf(set(90, 5, { task: "a" })),
			reportOf(set(90, 5, { task: "b" }))
		);
		expect(c.rows).toEqual([]);
		expect(c.notes.join(" ")).toContain("no task");
	});

	it("prints the verdict and a row per cell", () => {
		const text = renderComparison(compareReports(reportOf(set(90)), reportOf(set(60))));
		expect(text).toContain("WORSE");
		expect(text).toContain("build-list");
	});
});
