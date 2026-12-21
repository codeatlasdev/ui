import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runAuditCompare } from "../../src/cli/audit/compare-reports.ts";
import type { AuditFinding, AuditReport } from "../../src/cli/audit/types.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

// #1853: after an upgrade, tell the rules that got worse from the debt that was already there, per rule and per
// scene, from the report.json of two runs.
const finding = (rule: string, route = "/", width = 390, scheme: "light" | "dark" = "light") =>
	({ rule, route, scheme, viewport: { width, height: 800 }, severity: "error" }) as AuditFinding;
const report = (findings: AuditFinding[]) =>
	({
		url: "http://x",
		viewports: [390],
		reflow: 320,
		schemes: ["light"],
		out: "",
		routes: [],
		findings,
	}) as AuditReport;

/** Writes a run directory with its report.json; returns the directory. */
const run = (findings: AuditFinding[]) => {
	const dir = tmpDir("ca-audit-run-");
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, "report.json"), JSON.stringify(report(findings)));
	return dir;
};

const compare = async (args: string[]) => {
	const out: string[] = [];
	const err: string[] = [];
	const code = await runAuditCompare(args, {
		stdout: (t) => out.push(t),
		stderr: (t) => err.push(t),
	});
	return { code, out: out.join("\n"), err: err.join("\n") };
};

const before = [
	finding("target-size"),
	finding("text-overlap", "/orders"),
	...Array(5).fill(finding("contrast")),
];
const after = [
	...Array(3).fill(finding("target-size")),
	finding("text-overlap", "/orders"),
	finding("text-overlap", "/orders", 1280),
	...Array(2).fill(finding("contrast")),
	finding("nested-scroll", "/orders", 390, "dark"),
];

describe("audit compare (#1853)", () => {
	it("lists each rule with its count in A, in B and the delta, regressions first, and exits 2", async () => {
		const { code, out } = await compare([run(before), join(run(after), "report.json")]);
		expect(code).toBe(2);
		const rows = out
			.split("\n")
			.filter((l) => /^\s*[a-z-]+\s+\d+\s+\d+\s+[+-]?\d+$/.test(l))
			.map((l) => l.trim().split(/\s+/));
		const rules = rows.slice(0, 4);
		expect(rules).toEqual([
			["target-size", "1", "3", "+2"],
			["nested-scroll", "0", "1", "+1"],
			["text-overlap", "1", "2", "+1"],
			["contrast", "5", "2", "-3"],
		]);
	});

	it("counts per scene too: route, width and scheme", async () => {
		const { out } = await compare(["--json", run(before), run(after)]);
		const data = JSON.parse(out);
		expect(data.regressed).toBe(true);
		expect(data.scenes).toContainEqual({ scene: "/orders 1280 light", a: 0, b: 1, delta: 1 });
		expect(data.scenes).toContainEqual({ scene: "/orders 390 dark", a: 0, b: 1, delta: 1 });
		expect(data.scenes).toContainEqual({ scene: "/ 390 light", a: 6, b: 5, delta: -1 });
	});

	it("exits 0 when no rule increased, and 1 with a usage line for a missing report", async () => {
		expect((await compare([run(before), run(before.slice(1))])).code).toBe(0);
		const bad = await compare([run(before), join(tmpDir("ca-audit-none-"), "report.json")]);
		expect(bad.code).toBe(1);
		expect(bad.err).toContain("report.json");
		expect((await compare([run(before)])).err).toContain("usage: codeatlas-ui audit compare");
	});
});
