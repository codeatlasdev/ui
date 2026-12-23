import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { applyBaseline, baselineOf, markNew, readBaseline } from "../../src/cli/audit/baseline.ts";
import { describeInPage } from "../../src/cli/audit/describe.ts";
import { formatText } from "../../src/cli/audit/format.ts";
import type { AuditFinding, AuditReport } from "../../src/cli/audit/types.ts";

// #2661: a baseline knows a finding by what it is on, so a page can change around old debt.

const dir = mkdtempSync(join(tmpdir(), "ca-audit-baseline-"));
GlobalRegistrator.register();
afterEach(() => document.body.replaceChildren());
afterAll(async () => {
	rmSync(dir, { recursive: true, force: true });
	await GlobalRegistrator.unregister();
});

/** A small button `name`, the `at`-th of its parent. */
const small = (name: string, at: number, over: Partial<AuditFinding> = {}) =>
	({
		rule: "target-size",
		severity: "error",
		measured: "16x16 px",
		message: "",
		route: "/orders",
		scheme: "light",
		viewport: { width: 390, height: 800 },
		element: `button "${name}"`,
		selector: `main > button:nth-of-type(${at})`,
		...over,
	}) as AuditFinding;
const news = (before: AuditFinding[], now: AuditFinding[], visits = ["390 light"]) => {
	markNew(now, baselineOf(before, visits));
	return now.filter((f) => f.new).map((f) => f.element ?? f.rule);
};

describe("what is new against a baseline (#2661)", () => {
	it("an element that moved is not, nor one whose text changed in place", () => {
		const before = [small("Save", 1), small("Cancel", 2)];
		expect(news(before, [small("Save", 3), small("Cancel", 4)])).toEqual([]);
		expect(news(before, [small("Save draft", 1), small("Cancel", 2)])).toEqual([]);
	});

	it("a copy added to the page is, and so is a new element that took an old one's place", () => {
		const before = [small("Save", 1), small("Cancel", 2)];
		expect(news(before, [small("Save", 1), small("Cancel", 2), small("Save", 3)])).toEqual([
			'button "Save"',
		]);
		expect(news(before, [small("Help", 1), small("Save", 2), small("Cancel", 3)])).toEqual([
			'button "Help"',
		]);
	});

	it("another rule or route is, and a finding on the page itself is known by its rule", () => {
		const page = (rule: string) => small("", 0, { rule, element: undefined, selector: undefined });
		expect(news([small("Save", 1)], [small("Save", 1, { route: "/cart" })])).toHaveLength(1);
		expect(news([page("reflow")], [page("reflow"), page("empty-band")])).toEqual(["empty-band"]);
	});

	it("a scheme that was measured and clean is, a width that was never measured is not", () => {
		const dark = small("Save", 1, { scheme: "dark" });
		expect(news([small("Save", 1)], [dark], ["390 light", "390 dark"])).toHaveLength(1);
		const wide = small("Save", 1, { viewport: { width: 1920, height: 1080 } });
		expect(news([small("Save", 1)], [wide])).toEqual([]);
	});
});

describe("the baseline file", () => {
	const report = (findings: AuditFinding[]): AuditReport => ({
		url: "http://x.test",
		viewports: [390],
		reflow: 0,
		schemes: ["light"],
		out: dir,
		routes: [],
		findings,
	});

	it("is written once and read back", () => {
		const file = join(dir, "v2.json");
		const first = report([small("Save", 1)]);
		applyBaseline(first, file, readBaseline(file));
		expect(first.baseline).toMatchObject({ mode: "written", existing: 1 });
		const second = report([small("Save", 4), small("Help", 1)]);
		applyBaseline(second, file, readBaseline(file));
		expect(second.baseline).toEqual({ file, mode: "compared", existing: 1, new: 1 });
	});

	it("from before 5.2 is still read, by position, and the report says how to renew it", () => {
		const file = join(dir, "v1.json");
		const keys = ["target-size|/orders|main > button:nth-of-type(1)|390|light"];
		writeFileSync(file, JSON.stringify({ version: 1, keys }));
		const run = report([small("Save", 1), small("Save", 1, { scheme: "dark" })]);
		applyBaseline(run, file, readBaseline(file));
		expect(run.findings.map((f) => f.new)).toEqual([false, true]);
		expect(formatText(run)).toContain(`delete ${file} and run again`);
	});

	it("that is something else stops the run", () => {
		const file = join(dir, "other.json");
		for (const text of ["{}", '{"version":3,"visits":[],"findings":[]}', "not json"]) {
			writeFileSync(file, text);
			expect(() => readBaseline(file)).toThrow("baseline");
		}
	});
});

describe("describeInPage", () => {
	it("names an element by its role and what a person calls it, with the digits out", () => {
		document.body.innerHTML = `<button id="a"><svg></svg> 12  orders</button><label for="b">E-mail</label><input id="b">
			<div id="c" role="tab" aria-label="Paid">x</div><div id="d" class="card svelte-1x2y wide"></div>`;
		expect(describeInPage(["#a", "#b", "#c", "#d", "#gone", "", '[data-testid="a"b"]'])).toEqual([
			'button "# orders"',
			'input "E-mail"',
			'tab "Paid"',
			"div.card.wide",
			"",
			"",
			"",
		]);
	});
});
