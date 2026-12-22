import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import type { AuditBrowser, AuditBrowserPage } from "../../src/cli/audit/browser.ts";
import { auditScreens } from "../../src/cli/audit/engine.ts";
import { formatAction, formatText } from "../../src/cli/audit/format.ts";
import { themeScript } from "../../src/lib/integrations/head/theme-script.ts";
import { AUDIT_MATRIX, type AuditPage, defineAudit } from "../../src/lib/testing/define-audit.ts";

// #2283: a theme with a scheme of its own ignores the system preference, so the "light" and the "dark" visit
// measured the same page. The page here runs the init script an app ships, after the scripts the audit registers.

beforeAll(() => GlobalRegistrator.register({ url: "http://x.test/" }));
afterAll(() => GlobalRegistrator.unregister());
const out = mkdtempSync(join(tmpdir(), "ca-audit-scheme-"));
afterAll(() => rmSync(out, { recursive: true, force: true }));
afterEach(() => {
	localStorage.clear();
	document.documentElement.className = "";
});

const isDark = () => document.documentElement.classList.contains("dark");
const load = (scripts: (() => void)[], defaultScheme: "light" | "dark") => {
	for (const s of scripts) if (s.name !== "observeShifts" && s.name !== "observeTheme") s();
	new Function(themeScript({ defaultScheme }))();
};

/** One page per visit, whose screenshot is what `paint` says. */
function browser(shown: boolean[], paint: () => string): AuditBrowser {
	return {
		newContext: async () => {
			localStorage.clear();
			const scripts: (() => void)[] = [];
			const page = {
				goto: async () => {
					load(scripts, "dark");
					shown.push(isDark());
					return { status: () => 200 };
				},
				waitForLoadState: async () => {},
				addInitScript: async (s: () => void) => void scripts.push(s),
				screenshot: async ({ path }: { path: string }) => writeFileSync(path, paint()),
				on: () => {},
				url: () => "http://x.test/",
				keyboard: { press: async () => {} },
				setViewportSize: async () => {},
				emulateMedia: async () => {},
				evaluate: async ({ name }: { name: string }) => {
					if (name === "scrollThrough") return { capped: false };
					if (name === "isBlank") return false;
					if (/^(settle|auditLayout)$|InPage$/.test(name)) return [];
					return { findings: [], more: false, total: 0, native: true };
				},
			} as unknown as AuditBrowserPage;
			return {
				newPage: async () => page,
				storageState: async () => ({ cookies: [], origins: [] }),
				close: async () => {},
			};
		},
		close: async () => {},
	};
}

const run = (b: AuditBrowser) =>
	auditScreens({
		url: "http://x.test/",
		viewports: [390, 1280],
		reflow: false,
		tap: false,
		out,
		launch: async () => b,
	});

describe("the scheme of a visit (#2283)", () => {
	it("is the one it names in an app that opens dark", async () => {
		const shown: boolean[] = [];
		const report = await run(browser(shown, () => String(isDark())));
		expect(report.schemes).toEqual(["light", "dark"]);
		expect(shown).toEqual([false, true, false, true]);
		expect(report.routes[0]?.notes).toEqual([]);
	});

	it("says so once when light and dark look the same, on a clean route and to an agent", async () => {
		const report = await run(browser([], () => "one look"));
		const said = /light and dark look the same.*--schemes/;
		expect(report.routes[0]?.notes).toEqual([expect.stringMatching(said)]);
		expect(formatText(report)).toMatch(/✓ pass\n {2}note: light and dark look the same/);
		expect(formatAction(report, 6000)).toMatch(said);
	});

	it("is the project's in defineAudit too", async () => {
		const shown: Record<string, boolean> = {};
		const projects = AUDIT_MATRIX.filter((p) => p.name.startsWith("phone-360"));
		const audit = defineAudit<AuditPage>({
			scenes: [{ name: "home", path: "/" }],
			projects,
			detectors: {},
			outDir: join(out, "matrix"),
			env: { BASE_URL: "http://x.test" },
		});
		for (const v of (await audit.prepare()).expected) {
			localStorage.clear();
			const scripts: (() => void)[] = [];
			const page: AuditPage = {
				route: async () => {},
				addInitScript: async (s) => void scripts.push(s),
				goto: async () => {
					load(scripts, "light");
					shown[v.project] = isDark();
				},
			};
			await audit.visit(page, v.scene, v.project);
		}
		expect(shown).toEqual({ "phone-360-light": false, "phone-360-dark": true });
	});
});
