import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Ajv from "ajv-draft-04";
import addFormats from "ajv-formats";
import { chromium } from "playwright";
import { runAuditCommand } from "../src/cli/audit/command.ts";
import { auditScreens } from "../src/cli/audit/engine.ts";
import type { AuditReport } from "../src/cli/audit/types.ts";
import { ANSWER_KEY, serveFixtureApp } from "./fixtures/audit-app.ts";

// #1582: `codeatlas-ui audit` on a fixture app with planted defects. The answer key says which rule each page
// must report; a finding outside it is an invented one and fails the test. Real Chromium: `bun run test:fixtures`.

const PKG = join(import.meta.dir, "..");
const app = serveFixtureApp();
const dirs: string[] = [];
const tmp = () => {
	const d = mkdtempSync(join(tmpdir(), "ca-audit-e2e-"));
	dirs.push(d);
	return d;
};
afterAll(() => {
	app.stop();
	for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const run = async (args: Parameters<typeof runAuditCommand>[0], extra: { out?: string } = {}) => {
	const stdout: string[] = [];
	const stderr: string[] = [];
	const code = await runAuditCommand(
		{ ...args, out: extra.out ?? tmp() },
		{
			version: "9.9.9",
			cwd: PKG,
			stdout: (t) => stdout.push(t),
			stderr: (t) => stderr.push(t),
		}
	);
	return { code, out: stdout.join("\n"), err: stderr.join("\n") };
};

const rulesByRoute = (r: AuditReport) =>
	Object.fromEntries(
		r.routes.map((x) => [x.route, [...new Set(x.findings.map((f) => f.rule))].sort()])
	);

describe("the answer key", () => {
	let report: AuditReport;
	beforeAll(async () => {
		report = await auditScreens({
			url: app.url,
			routes: Object.keys(ANSWER_KEY),
			viewports: [390, 1280],
			out: tmp(),
			cwd: PKG,
		});
	}, 240_000);

	it("reports the planted defects and invents none", () => {
		expect(rulesByRoute(report)).toEqual(ANSWER_KEY);
		expect(report.routes.every((r) => r.rendered)).toBe(true);
	});

	it("measures the defect at the widths and in the schemes it appears in", () => {
		const tight = report.findings.filter(
			(f) => f.rule === "tight-stack" && f.route === "/glued-fields"
		);
		expect(tight.map((f) => `${f.viewport.width} ${f.scheme}`).sort()).toEqual([
			"1280 dark",
			"1280 light",
			"390 dark",
			"390 light",
		]);
		// The reflow check is its own visit at 320, in both schemes, and only that rule.
		const reflow = report.findings.filter((f) => f.rule === "reflow-320");
		expect(reflow.map((f) => f.viewport.width)).toEqual([320, 320]);
		expect(reflow[0].measured).toContain("#wide");
	});

	it("fills each finding with the registry's check, why and fix", () => {
		for (const f of report.findings) {
			expect(f.check.length).toBeGreaterThan(10);
			expect(f.why.length).toBeGreaterThan(10);
			expect(f.fix.length).toBeGreaterThan(10);
			expect(f.route).toStartWith("/");
		}
	});

	it("names file:line when the element carries the place of a dev build", () => {
		const at = report.findings.find((f) => f.source)?.source;
		expect(at).toEqual({ file: "src/routes/orders/+page.svelte", line: 12, column: 3 });
	});

	it("saves the top and the end of every visit", () => {
		const clean = report.routes.find((r) => r.route === "/clean");
		expect(clean?.captures.map((c) => `${c.viewport} ${c.scheme}`).sort()).toEqual([
			"1280 dark",
			"1280 light",
			"320 dark",
			"320 light",
			"390 dark",
			"390 light",
		]);
		for (const c of clean?.captures ?? []) {
			expect(existsSync(c.top)).toBe(true);
			expect(existsSync(c.end)).toBe(true);
			expect(readFileSync(c.top).subarray(1, 4).toString()).toBe("PNG");
		}
		expect(existsSync(join(report.out, "report.json"))).toBe(true);
	});

	it("a page that scrolls to the end shows a different end", async () => {
		const wide = await auditScreens({
			url: app.url,
			routes: ["/late-banner"],
			viewports: [390],
			schemes: ["light"],
			reflow: false,
			out: tmp(),
			cwd: PKG,
		});
		const c = wide.routes[0].captures[0];
		expect(readFileSync(c.top).equals(readFileSync(c.end))).toBe(false);
	});
});

describe("exit codes", () => {
	const quick = { viewports: "390", schemes: "light" };

	it("0 for a clean screen, text says ✓ pass", async () => {
		const r = await run({ url: app.url, routes: ["/clean"], ...quick });
		expect(r.code).toBe(0);
		expect(r.out).toContain("/clean  ✓ pass");
	}, 60_000);

	it("2 for a screen with findings, grouped under its route", async () => {
		const r = await run({ url: app.url, routes: ["/clean", "/glued-fields"], ...quick });
		expect(r.code).toBe(2);
		expect(r.out).toContain("/clean  ✓ pass");
		expect(r.out).toMatch(/\/glued-fields\n {2}#b {2}error {2}tight-stack/);
		expect(r.out).toContain("Fix: Leave the spacing to `FormSection`");
	}, 60_000);

	it("1 for a route that answers 500, and nothing on it is critiqued", async () => {
		const r = await run({ url: app.url, routes: ["/boom"], ...quick });
		expect(r.code).toBe(1);
		expect(r.out).toContain("/boom  ✗ could not render: HTTP 500");
		expect(r.out).not.toContain("✓ pass");
		expect(r.out).not.toContain("Fix:");
	}, 60_000);

	it("1 for a 404, and for a route that does not answer before the timeout", async () => {
		const gone = await run({ url: app.url, routes: ["/nowhere"], ...quick });
		expect(gone.code).toBe(1);
		expect(gone.out).toContain("HTTP 404");
		const hang = await run({ url: app.url, routes: ["/hang"], ...quick, timeout: "2" });
		expect(hang.code).toBe(1);
		expect(hang.out).toMatch(/\/hang {2}✗ could not render: .*[Tt]imeout/);
	}, 60_000);

	it("1 when one route does not render even if another has findings; the rendered one is still reported", async () => {
		const r = await run({ url: app.url, routes: ["/glued-fields", "/boom"], ...quick });
		expect(r.code).toBe(1);
		expect(r.out).toContain("tight-stack");
		expect(r.out).toContain("HTTP 500");
	}, 60_000);

	it("1 with a usage error for a bad option, before any browser starts", async () => {
		expect((await run({ url: app.url, viewports: "wide" })).code).toBe(1);
		expect((await run({ url: app.url, schemes: "sepia" })).err).toContain("--schemes");
		expect((await run({ url: app.url, format: "xml" })).err).toContain("--format");
		expect((await run({})).err).toContain("usage:");
	});
});

describe("the tap check", () => {
	const one = (route: string, extra: Partial<Parameters<typeof auditScreens>[0]> = {}) =>
		auditScreens({
			url: app.url,
			routes: [route],
			viewports: [390],
			schemes: ["light"],
			reflow: false,
			out: tmp(),
			cwd: PKG,
			...extra,
		});

	it("a button that navigates does not take the page's result with it (#1620)", async () => {
		const [r] = (await one("/tap-navigates")).routes;
		expect(r.rendered).toBe(true);
		expect(r.reason).toBeUndefined();
		expect(r.incomplete).toBeUndefined();
		// The static finding is judged on this page, and so is the button after the one that navigates.
		expect(rulesByRoute({ routes: [r] } as AuditReport)).toEqual({
			"/tap-navigates": ["focus-after-tap", "tight-stack"],
		});
		const tap = r.findings.find((f) => f.rule === "focus-after-tap");
		expect(tap?.measured).toContain("Refresh");
		expect(r.notes).toEqual([]);
	}, 60_000);

	it("a page whose buttons do not navigate is judged the same", async () => {
		const [r] = (await one("/focus-drop")).routes;
		expect(r.rendered).toBe(true);
		expect(r.findings.map((f) => f.rule)).toEqual(["focus-after-tap"]);
	}, 60_000);

	it("--no-tap activates nothing: the navigating button stays unpressed", async () => {
		const [r] = (await one("/tap-navigates", { tap: false })).routes;
		expect(r.rendered).toBe(true);
		expect(r.findings.map((f) => f.rule)).toEqual(["tight-stack"]);
	}, 60_000);
});

describe("baseline", () => {
	const quick = { viewports: "390", schemes: "light" };

	it("separates new from existing and fails only on new", async () => {
		const file = join(tmp(), "baseline.json");
		// 1. no file: the current findings are written, the run is accepted.
		const first = await run({ url: app.url, routes: ["/glued-fields"], baseline: file, ...quick });
		expect(first.code).toBe(0);
		expect(first.out).toContain(`baseline written to ${file}`);
		expect(JSON.parse(readFileSync(file, "utf8")).keys).toEqual([
			"tight-stack|/glued-fields|#b|390|light",
		]);

		// 2. the same screen: everything is in the baseline.
		const same = await run({ url: app.url, routes: ["/glued-fields"], baseline: file, ...quick });
		expect(same.code).toBe(0);
		expect(same.out).toContain("0 new, 1 in the baseline");
		expect(same.out).not.toContain("NEW");

		// 3. a new defect on another route: only that one is new, and the run fails.
		const more = await run({
			url: app.url,
			routes: ["/glued-fields", "/focus-drop"],
			baseline: file,
			format: "json",
			...quick,
		});
		expect(more.code).toBe(2);
		const json = JSON.parse(more.out) as AuditReport;
		expect(json.baseline).toMatchObject({ mode: "compared", existing: 1, new: 1 });
		expect(json.findings.map((f) => [f.rule, f.new])).toEqual([
			["tight-stack", false],
			["focus-after-tap", true],
		]);
	}, 120_000);

	it("does not write a baseline from a run where a route did not render", async () => {
		const file = join(tmp(), "baseline.json");
		const r = await run({
			url: app.url,
			routes: ["/glued-fields", "/boom"],
			baseline: file,
			...quick,
		});
		expect(r.code).toBe(1);
		expect(existsSync(file)).toBe(false);
		expect(r.out).toContain("baseline not written");
	}, 60_000);

	it("refuses a file that is not a baseline instead of calling everything new", async () => {
		const file = join(tmp(), "baseline.json");
		writeFileSync(file, '{"hello":1}');
		const r = await run({ url: app.url, routes: ["/clean"], baseline: file, ...quick });
		expect(r.code).toBe(1);
		expect(r.err).toContain("is not a codeatlas-ui audit baseline");
	}, 60_000);
});

describe("SARIF", () => {
	it("a real run validates against the 2.1.0 schema, with the defect located and the broken route notified", async () => {
		const schema = JSON.parse(
			readFileSync(join(import.meta.dir, "fixtures/sarif-schema-2.1.0.json"), "utf8")
		);
		const ajv = new Ajv({ strict: false, allErrors: true });
		addFormats(ajv);
		const validate = ajv.compile(schema);
		const r = await run({
			url: app.url,
			routes: ["/small-target", "/boom"],
			viewports: "1280",
			schemes: "light",
			format: "sarif",
		});
		expect(r.code).toBe(1);
		const log = JSON.parse(r.out);
		expect(validate(log)).toBe(true);
		expect(validate.errors ?? []).toEqual([]);
		const result = log.runs[0].results[0];
		expect(result.ruleId).toBe("target-size");
		expect(result.locations[0].physicalLocation.artifactLocation.uri).toBe(
			"src/routes/orders/+page.svelte"
		);
		expect(log.runs[0].invocations[0].executionSuccessful).toBe(false);
	}, 60_000);
});

describe("no browser", () => {
	it("says how to install Playwright's Chromium and exits 1 when it cannot launch", async () => {
		const stderr: string[] = [];
		const code = await runAuditCommand(
			{ url: app.url, routes: ["/clean"], out: tmp() },
			{
				version: "0",
				cwd: PKG,
				stderr: (t) => stderr.push(t),
				launch: async () => {
					throw new Error("Executable doesn't exist at /nowhere/chrome");
				},
			}
		);
		expect(code).toBe(1);
		expect(stderr.join("\n")).toContain("bunx playwright install chromium");
	});
});

// The installed Chromium is what the tests above launch: fail with a reason, not a stack, when it is missing.
describe("environment", () => {
	it("has a Chromium", () => {
		expect(existsSync(chromium.executablePath())).toBe(true);
	});
});
