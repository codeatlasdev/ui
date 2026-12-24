import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditScreens } from "../../src/cli/audit/engine.ts";
import { formatText } from "../../src/cli/audit/format.ts";
import { openAuditBrowser } from "../../src/cli/audit/open-browser.ts";
import { fakeAuditBrowser } from "../_helpers/audit-browser.ts";

// #2662: `--browser webkit|both` runs the audit in the engine the app ships in.

const dir = mkdtempSync(join(tmpdir(), "ca-audit-webkit-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** A project whose Playwright says which engine it launched. */
const project = (name: string, webkit: string) => {
	const at = join(dir, name);
	mkdirSync(join(at, "node_modules/playwright"), { recursive: true });
	writeFileSync(
		join(at, "node_modules/playwright/index.js"),
		`exports.chromium = { launch: async () => ({ engine: "chromium" }) };\nexports.webkit = { launch: ${webkit} };\n`
	);
	return at;
};

describe("the browser of an audit", () => {
	it("launches WebKit when asked for it", async () => {
		const cwd = project("ok", `async () => ({ engine: "webkit" })`);
		expect(await openAuditBrowser({ cwd }, () => {}, "webkit")).toMatchObject({ engine: "webkit" });
		expect(await openAuditBrowser({ cwd }, () => {})).toMatchObject({ engine: "chromium" });
	});

	it("says how to install a WebKit that is missing", async () => {
		const cwd = project("bare", `async () => { throw new Error("Executable doesn't exist"); }`);
		await expect(openAuditBrowser({ cwd }, () => {}, "webkit")).rejects.toThrow(
			"bunx playwright install webkit"
		);
	});

	it("does not attach WebKit to a Chrome", async () => {
		await expect(
			openAuditBrowser({ cdp: "http://127.0.0.1:9222" }, () => {}, "webkit")
		).rejects.toThrow("--cdp");
	});
});

describe("both engines", () => {
	it("merge the same finding, tag the rest and name the engines", async () => {
		const report = await auditScreens({
			url: "http://x.test/",
			viewports: [390],
			schemes: ["light"],
			reflow: false,
			browser: "both",
			out: join(dir, "out"),
			launch: async (engine) =>
				fakeAuditBrowser((name) => {
					if (name !== "stylesheetInPage") return [];
					const message = engine === "webkit" ? "no style in WebKit" : "no style";
					return [
						{ detector: "global-stylesheet", severity: "error", message: "no tokens" },
						{ detector: "global-stylesheet", severity: "error", message },
					];
				}),
		});
		expect(report.findings.map((f) => [f.measured, f.browsers])).toEqual([
			["no tokens", ["chromium", "webkit"]],
			["no style", ["chromium"]],
			["no style in WebKit", ["webkit"]],
		]);
		expect(formatText(report)).toContain("in Chromium and WebKit");
		expect(report.routes[0]?.notes.join()).toContain("estimated");
	});
});
