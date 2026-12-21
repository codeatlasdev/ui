import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AuditBrowser, AuditBrowserPage } from "../../src/cli/audit/browser.ts";
import { auditScreens } from "../../src/cli/audit/engine.ts";
import { exitCodeOf, formatAction, formatSarif, formatText } from "../../src/cli/audit/format.ts";

// #1620: "could not render" is the route's failure (HTTP, crash, blank, a state out of reach). A route that
// rendered and that the audit could not judge says so in other words: it is not a page that did not render.

const out = mkdtempSync(join(tmpdir(), "ca-audit-engine-"));
afterAll(() => rmSync(out, { recursive: true, force: true }));

/** A page that loads, settles and has content, then fails the first time a detector reads it. */
function browserWhere(judge: Error): AuditBrowser {
	const page = {
		goto: async () => ({ status: () => 200 }),
		waitForLoadState: async () => {},
		addInitScript: async () => {},
		screenshot: async () => {},
		on: () => {},
		url: () => "http://x.test/",
		keyboard: { press: async () => {} },
		evaluate: async (fn: { name: string }) => {
			if (fn.name === "scrollThrough") return { steps: 0, capped: false };
			if (fn.name === "settle") return [];
			if (fn.name === "isBlank") return false;
			if (fn.name === "scrollTo") return undefined;
			throw judge;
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
