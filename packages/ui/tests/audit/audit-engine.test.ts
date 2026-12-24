import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AuditBrowser, AuditBrowserPage } from "../../src/cli/audit/browser.ts";
import { auditScreens } from "../../src/cli/audit/engine.ts";
import { exitCodeOf, formatAction, formatText } from "../../src/cli/audit/format.ts";
import { formatSarif } from "../../src/cli/audit/sarif.ts";
import type { OptInDetectorName } from "../../src/lib/testing/detectors/opt-in.ts";

// #1620: "could not render" is the route's failure (HTTP, crash, blank, a state out of reach). A route that
// rendered and that the audit could not judge says so in other words: it is not a page that did not render.

const out = mkdtempSync(join(tmpdir(), "ca-audit-engine-"));
afterAll(() => rmSync(out, { recursive: true, force: true }));

/** A browser whose one page renders and answers `evaluate` with `answer` (by the function's name). */
function browserWith(answer: (name: string) => unknown): AuditBrowser {
	const page = {
		goto: async () => ({ status: () => 200 }),
		waitForLoadState: async () => {},
		addInitScript: async () => {},
		screenshot: async () => {},
		on: () => {},
		url: () => "http://x.test/",
		keyboard: { press: async () => {} },
		setViewportSize: async () => {},
		emulateMedia: async () => {},
		mainFrame: () => page,
		route: async () => {},
		unroute: async () => {},
		evaluate: async (fn: { name: string }) => {
			if (fn.name === "scrollThrough") return { steps: 0, capped: false };
			if (fn.name === "settle") return [];
			if (fn.name === "isBlank") return false;
			if (fn.name === "scrollTo") return undefined;
			return answer(fn.name);
		},
	} as unknown as AuditBrowserPage;
	return {
		newContext: async () => ({
			newPage: async () => page,
			storageState: async () => ({ cookies: [], origins: [] }),
			close: async () => {},
		}),
		close: async () => {},
	};
}

/** A page that loads, settles and has content, then fails the first time a detector reads it. */
const browserWhere = (judge: Error) =>
	browserWith(() => {
		throw judge;
	});

describe("a page without the global stylesheet", () => {
	it("says that alone, and runs no measure that would only follow from it", async () => {
		const ran: string[] = [];
		const report = await auditScreens({
			url: "http://x.test/",
			viewports: [390],
			schemes: ["light"],
			out,
			launch: async () =>
				browserWith((name) => {
					ran.push(name);
					if (name !== "stylesheetInPage") return [];
					return [{ detector: "global-stylesheet", severity: "error", message: "no style" }];
				}),
		});
		expect(report.findings.map((f) => f.rule)).toEqual(["global-stylesheet", "global-stylesheet"]);
		expect(ran).not.toContain("emptinessInPage");
		expect(exitCodeOf(report)).toBe(2);
	});
});

describe("a route the audit could not judge", () => {
	it("is not reported as a page that did not render", async () => {
		const report = await auditScreens({
			url: "http://x.test/",
			viewports: [390],
			schemes: ["light"],
			reflow: false,
			out,
			launch: async () => browserWhere(new Error("page.evaluate: a detector broke\nCall log: …")),
		});
		const [r] = report.routes;
		expect(r.rendered).toBe(true);
		expect(r.reason).toBeUndefined();
		expect(r.incomplete).toBe("page.evaluate: a detector broke");
		// Still an incomplete answer: exit 1, in every format, and never a ✓ pass.
		expect(exitCodeOf(report)).toBe(1);
		expect(formatText(report)).toContain("✗ could not be audited: page.evaluate: a detector broke");
		expect(formatText(report)).not.toContain("could not render");
		expect(formatText(report)).not.toContain("✓ pass");
		expect(formatAction(report, 6000)).toContain("could not be audited");
		expect(formatAction(report, 6000)).not.toContain("could not render");
		expect(formatSarif(report, "9.9.9")).toContain("could not be audited");
	});
});

describe("opt-in detectors (#2122)", () => {
	/** Every detector answers nothing; records which in-page functions ran. */
	const quietBrowser = (seen: string[]) =>
		browserWith((name) => {
			seen.push(name);
			if (name === "focusReturnInPage") return 0;
			if (/InPage$|auditLayout/.test(name)) return [];
			return { findings: [], more: false, total: 0, native: true };
		});
	const ran = async (detectors?: OptInDetectorName[]) => {
		const seen: string[] = [];
		const report = await auditScreens({
			url: "http://x.test/",
			viewports: [390],
			schemes: ["light"],
			reflow: false,
			tap: false,
			out,
			detectors,
			launch: async () => quietBrowser(seen),
		});
		expect(report.routes[0]?.incomplete).toBeUndefined();
		return [...new Set(seen)].filter((n) =>
			/^(unreachable|paintedOver|focusReturn|scrollJank)/.test(n)
		);
	};

	it("runs painted-over by default, and the others --detectors names", async () => {
		expect(await ran()).toEqual(["paintedOverInPage"]);
		expect(await ran(["focus-return", "painted-over"])).toEqual([
			"paintedOverInPage",
			"focusReturnInPage",
		]);
	});
});

describe("the tap check is asked for (#2658)", () => {
	const pressed = async (tap?: boolean) => {
		const seen: string[] = [];
		await auditScreens({
			url: "http://x.test/",
			viewports: [390],
			schemes: ["light"],
			reflow: false,
			out,
			...(tap === undefined ? {} : { tap }),
			launch: async () =>
				browserWith((name) => {
					seen.push(name);
					return /InPage$|auditLayout/.test(name)
						? []
						: { findings: [], more: false, total: 0, native: true };
				}),
		});
		return seen.includes("markInPage");
	};

	it("presses nothing by default, and does with tap: true", async () => {
		expect(await pressed()).toBe(false);
		expect(await pressed(true)).toBe(true);
	});
});

describe("what the audit did not open (#2797)", () => {
	const audit = (closed: { tabs: number; dialogs: number }) =>
		auditScreens({
			url: "x.test.local:1",
			viewports: [390, 1280],
			schemes: ["light"],
			reflow: false,
			out,
			launch: async () =>
				browserWith((name) => {
					if (name === "closedInPage") return closed;
					return /InPage$|auditLayout/.test(name)
						? []
						: { findings: [], more: false, total: 0, native: true };
				}),
		});

	it("says it in one line, and nothing when there is nothing closed", async () => {
		const [r] = (await audit({ tabs: 2, dialogs: 1 })).routes;
		expect(r?.url).toBe("http://x.test.local:1/");
		expect(r?.notes.filter((n) => n.startsWith("not opened"))).toEqual([
			"not opened: 2 tabs, 1 dialog. Only the default state was judged",
		]);
		const [none] = (await audit({ tabs: 0, dialogs: 0 })).routes;
		expect(none?.notes).toEqual([]);
	});
});
