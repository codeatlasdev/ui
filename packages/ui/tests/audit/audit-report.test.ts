import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Ajv from "ajv-draft-04";
import addFormats from "ajv-formats";
import { baselineKey, markNew } from "../../src/cli/audit/baseline.ts";
import { exitCodeOf, formatAction, formatJson, formatText } from "../../src/cli/audit/format.ts";
import { formatSarif } from "../../src/cli/audit/sarif.ts";
import type { AuditFinding, AuditReport, RouteReport } from "../../src/cli/audit/types.ts";

// #1582: what `codeatlas-ui audit` and `audit_screen` print, over MEASURED data: no browser here.

const finding = (over: Partial<AuditFinding> = {}): AuditFinding => ({
	rule: "target-size",
	severity: "error",
	check: "A pointer target is at least 24 by 24 CSS px.",
	why: "Small targets are missed by fingers.",
	fix: "Use Button size md.",
	measured: "button is 16x16 px",
	message: "button is 16x16 px. Check: ... Why: ... Fix: ...",
	route: "/orders",
	scheme: "light",
	viewport: { width: 390, height: 800 },
	selector: "main > button.small",
	...over,
});

const route = (over: Partial<RouteReport> = {}): RouteReport => ({
	route: "/orders",
	url: "http://localhost:4173/orders",
	rendered: true,
	findings: [],
	captures: [],
	notes: [],
	...over,
});

const report = (routes: RouteReport[], over: Partial<AuditReport> = {}): AuditReport => ({
	url: "http://localhost:4173",
	viewports: [390],
	reflow: 320,
	schemes: ["light"],
	out: "/tmp/audit",
	routes,
	findings: routes.flatMap((r) => r.findings),
	...over,
});

const clean = report([route()]);
const dirty = report([route({ findings: [finding()] })]);

describe("baseline key", () => {
	it("is rule, route, selector, viewport width and scheme, and nothing that moves", () => {
		const key = baselineKey(finding());
		for (const part of ["target-size", "/orders", "main > button.small", "390", "light"])
			expect(key).toContain(part);
		expect(baselineKey(finding({ measured: "button is 15x15 px", rect: { x: 1, y: 2 } }))).toBe(
			key
		);
		expect(baselineKey(finding({ scheme: "dark" }))).not.toBe(key);
		expect(baselineKey(finding({ viewport: { width: 360, height: 800 } }))).not.toBe(key);
		expect(baselineKey(finding({ route: "/cart" }))).not.toBe(key);
		expect(baselineKey(finding({ selector: "main > button.big" }))).not.toBe(key);
		expect(baselineKey(finding({ rule: "reflow" }))).not.toBe(key);
	});

	it("marks only the findings that are not in the baseline, counting repeats", () => {
		const a = finding();
		const b = finding({ selector: "footer a" });
		const keys = [baselineKey(a)];
		const run = [finding(), b, finding()];
		markNew(run, keys);
		// The first copy of `a` is the one the baseline knows; the second copy and `b` are new.
		expect(run.map((f) => f.new)).toEqual([false, true, true]);
	});
});

describe("exit code", () => {
	it("is 0 when clean, 2 with findings, 1 when a route did not render", () => {
		expect(exitCodeOf(clean)).toBe(0);
		expect(exitCodeOf(dirty)).toBe(2);
		const broken = report([route({ rendered: false, reason: "HTTP 500" })]);
		expect(exitCodeOf(broken)).toBe(1);
		// Not rendering wins over findings: the audit is incomplete.
		expect(exitCodeOf(report([...dirty.routes, ...broken.routes]))).toBe(1);
	});

	it("against a baseline fails only on new findings", () => {
		const existing = report([route({ findings: [finding({ new: false })] })], {
			baseline: { file: "b.json", mode: "compared", existing: 1, new: 0 },
		});
		expect(exitCodeOf(existing)).toBe(0);
		const fresh = report([route({ findings: [finding({ new: true })] })], {
			baseline: { file: "b.json", mode: "compared", existing: 0, new: 1 },
		});
		expect(exitCodeOf(fresh)).toBe(2);
	});
});

describe("text", () => {
	it("says ✓ pass for a clean route and groups findings by route and file", () => {
		const text = formatText(
			report([
				route({ route: "/ok" }),
				route({
					findings: [
						finding({ source: { file: "src/routes/orders/+page.svelte", line: 12, column: 3 } }),
						finding({ rule: "reflow", measured: "page is 41px wider", selector: undefined }),
					],
				}),
			])
		);
		expect(text).toMatch(/\/ok\s+✓ pass/);
		expect(text.indexOf("/ok")).toBeLessThan(text.indexOf("/orders"));
		expect(text).toContain("src/routes/orders/+page.svelte:12");
		expect(text).toContain("target-size");
		expect(text).toContain("button is 16x16 px");
		expect(text).toContain("Fix: Use Button size md.");
		expect(text).toContain("390 light");
	});

	it("says a route did not render, and why, and critiques nothing of it", () => {
		const text = formatText(report([route({ rendered: false, reason: "HTTP 500" })]));
		expect(text).toContain("could not render");
		expect(text).toContain("HTTP 500");
		expect(text).not.toContain("✓ pass");
	});

	it("marks the new findings against a baseline", () => {
		const text = formatText(
			report(
				[route({ findings: [finding({ new: true }), finding({ selector: "a", new: false })] })],
				{
					baseline: { file: "b.json", mode: "compared", existing: 1, new: 1 },
				}
			)
		);
		expect(text.match(/\bNEW\b/g)?.length).toBe(1);
		expect(text).toContain("1 new");
	});
});

describe("json", () => {
	it("is the report", () => {
		expect(JSON.parse(formatJson(dirty)).routes[0].findings[0].rule).toBe("target-size");
	});
});

const schema = JSON.parse(
	readFileSync(join(import.meta.dir, "../fixtures/sarif-schema-2.1.0.json"), "utf8")
);
const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);
const validate = ajv.compile(schema);
const sarif = (r: AuditReport) => JSON.parse(formatSarif(r, "9.9.9"));

describe("SARIF 2.1.0", () => {
	const full = report(
		[
			route({
				findings: [
					finding({ source: { file: "src/routes/my orders/+page.svelte", line: 12, column: 3 } }),
					finding({ rule: "reflow", severity: "warn", selector: undefined, new: true }),
				],
			}),
			route({ route: "/boom", rendered: false, reason: "HTTP 500" }),
		],
		{ baseline: { file: "b.json", mode: "compared", existing: 1, new: 1 } }
	);

	it("validates against the schema, clean, dirty and with a route that did not render", () => {
		for (const r of [clean, dirty, full]) {
			const ok = validate(sarif(r));
			expect(validate.errors ?? []).toEqual([]);
			expect(ok).toBe(true);
		}
	});

	it("is not vacuous: the schema rejects a log without its version", () => {
		const { version: _v, ...broken } = sarif(dirty);
		expect(validate(broken)).toBe(false);
	});

	it("carries the rule, level, location, fingerprint and baseline state", () => {
		const log = sarif(full);
		expect(log.version).toBe("2.1.0");
		const run = log.runs[0];
		expect(run.tool.driver.name).toBe("codeatlas-ui");
		expect(run.tool.driver.version).toBe("9.9.9");
		expect(run.tool.driver.rules.map((r: { id: string }) => r.id).sort()).toEqual([
			"reflow",
			"target-size",
		]);
		const [a, b] = run.results;
		expect(a.ruleId).toBe("target-size");
		expect(a.level).toBe("error");
		expect(a.locations[0].physicalLocation.artifactLocation.uri).toBe(
			"src/routes/my%20orders/+page.svelte"
		);
		expect(a.locations[0].physicalLocation.region).toEqual({ startLine: 12, startColumn: 3 });
		expect(a.baselineState).toBe("unchanged");
		expect(a.partialFingerprints["codeatlasAuditKey/v1"]).toBe(baselineKey(full.findings[0]));
		expect(b.level).toBe("warning");
		expect(b.baselineState).toBe("new");
		expect(run.invocations[0].executionSuccessful).toBe(false);
		expect(run.invocations[0].toolExecutionNotifications[0].message.text).toContain("HTTP 500");
	});
});

describe("action text (MCP)", () => {
	it("is one block per finding: rule, measured, fix, where", () => {
		const text = formatAction(
			report([
				route({ findings: [finding({ source: { file: "a/+page.svelte", line: 4, column: 1 } })] }),
			]),
			10_000
		);
		expect(text).toContain("target-size");
		expect(text).toContain("button is 16x16 px");
		expect(text).toContain("Fix: Use Button size md.");
		expect(text).toContain("a/+page.svelte:4");
	});

	it("is capped, cuts between findings and says where the rest is", () => {
		const many = Array.from({ length: 200 }, (_, i) => finding({ selector: `li:nth-child(${i})` }));
		const text = formatAction(report([route({ findings: many })]), 3000);
		expect(text.length).toBeLessThanOrEqual(3400);
		expect(text).toMatch(/\d+ more findings? in the report file/);
		expect(text).not.toContain("li:nth-child(199)");
	});
});
