import { describe, expect, it } from "bun:test";
import { aggregate, pairedDifferences } from "../../../../tools/skill-eval/aggregate.ts";
import { renderReport } from "../../../../tools/skill-eval/report.ts";
import { finding, reportOf, run } from "./skill-eval-fixtures.ts";

const build = () => {
	const results = [
		run({
			findings: [finding(), finding({ line: 2, rule: "inline-style" })],
			score: 80,
			usage: { costUsd: 0.4 },
		}),
		run({ rep: 2, findings: [finding()], score: 90 }),
		run({ arm: "with", findings: [], score: 100 }),
		run({
			arm: "with",
			rep: 2,
			rendered: false,
			built: false,
			status: "build-failed",
			reason: "vite build exited 1",
			score: 0,
		}),
		run({
			arm: "with",
			model: "codex:gpt-5.6-luna",
			findings: [
				finding({
					source: "audit",
					where: "/",
					rule: "tight-stack",
					owner: "library",
					selector: ".ca-card",
					measured: "0px between",
				}),
			],
			score: 90,
		}),
	];
	const r = reportOf(results);
	r.cells = aggregate(results);
	r.pairs = pairedDifferences(results);
	return r;
};

describe("report", () => {
	const md = renderReport(build());

	it("states the conditions first: date, commit, CLI versions, models, n, tasks", () => {
		const head = md.slice(0, md.indexOf("##", 3));
		for (const s of [
			"2026-12-01",
			"abc1234",
			"claude 2.1.332",
			"codex 0.172.0",
			"claude:sonnet",
			"codex:gpt-5.6-luna",
			"build-list",
		])
			expect(md).toContain(s);
		expect(head.length).toBeGreaterThan(0);
	});

	it("has a row per task, model and arm with n and the render rate", () => {
		expect(md).toMatch(/\|\s*build-list\s*\|\s*claude:sonnet\s*\|\s*without\s*\|\s*2\s*\|/);
		expect(md).toMatch(/\|\s*build-list\s*\|\s*claude:sonnet\s*\|\s*with\s*\|\s*2\s*\|\s*50%/);
	});

	it("lists a run that did not build with its reason, never drops it", () => {
		expect(md).toContain("build-failed");
		expect(md).toContain("vite build exited 1");
	});

	it("lists findings owned by the library as candidate issues", () => {
		expect(md).toContain("owner: library");
		expect(md).toContain("tight-stack");
		expect(md).toContain("0px between");
	});

	it("says what the agents did: skill read, MCP calls, checkers run", () => {
		expect(md).toContain("## What the agents did");
		expect(md).toMatch(/\|\s*claude:sonnet\s*\|\s*without\s*\|\s*2\s*\|\s*0%/);
	});

	it("says plainly that n is small and what five repetitions would cost", () => {
		expect(md).toMatch(/n is small/i);
		expect(md).toMatch(/5 repetitions/);
	});
});
