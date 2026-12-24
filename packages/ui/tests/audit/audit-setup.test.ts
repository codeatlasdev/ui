import { afterAll, describe, expect, it } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { auditScreen } from "../../src/cli/audit/agent.ts";
import type { AuditBrowser, AuditBrowserPage } from "../../src/cli/audit/browser.ts";
import { runAuditCommand } from "../../src/cli/audit/command.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

/** A browser that records what happens, in order; every detector finds nothing. */
function fake(calls: string[]): () => Promise<AuditBrowser> {
	const page = {
		goto: async () => {
			calls.push("goto");
			return { status: () => 200 };
		},
		waitForLoadState: async () => {},
		addInitScript: async (fn: { name: string }) => {
			if (fn.name === "mockNative") calls.push("init");
		},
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
			if (fn.name === "scrollThrough") return { capped: false };
			if (fn.name === "isBlank") return false;
			if (fn.name === "scrollTo") return undefined;
			return [];
		},
	} as unknown as AuditBrowserPage;
	return async () => ({
		newContext: async () => ({
			newPage: async () => page,
			storageState: async () => ({ cookies: [], origins: [] }),
			close: async () => {},
		}),
		close: async () => {},
	});
}

const project = () => {
	const cwd = tmpDir("ca-setup-");
	writeFileSync(
		join(cwd, "audit.setup.mjs"),
		`export async function init(page) { await page.addInitScript(function mockNative() {}); }
export const states = [{ name: "settings", setup: async () => {} }];
`
	);
	return cwd;
};

describe("audit --setup (#2664)", () => {
	it("runs init before goto and audits each state as route [state]", async () => {
		const cwd = project();
		const calls: string[] = [];
		const out: string[] = [];
		const log: string[] = [];
		await runAuditCommand(
			{ url: "http://x.test/", setup: "audit.setup.mjs", viewports: "390", schemes: "light" },
			{
				version: "0",
				cwd,
				launch: fake(calls),
				stdout: (t) => out.push(t),
				stderr: (t) => log.push(t),
			}
		);
		expect(calls.indexOf("init")).toBe(0);
		expect(calls.indexOf("goto")).toBeGreaterThan(calls.indexOf("init"));
		expect(log).toContain("auditing / [settings]");
	});

	it("is the same field in audit_screen", async () => {
		const cwd = project();
		const calls: string[] = [];
		const r = await auditScreen(
			{ url: "http://x.test/", setup: "audit.setup.mjs", viewports: [390], schemes: ["light"] },
			{ cwd, launch: fake(calls), out: join(cwd, "out") }
		);
		expect(r.text).toContain("settings");
		expect(calls[0]).toBe("init");
	});

	it("names the shape a setup file must have", async () => {
		const cwd = tmpDir("ca-setup-");
		writeFileSync(join(cwd, "bad.mjs"), "export const states = [{ name: 'x' }];\n");
		const log: string[] = [];
		const code = await runAuditCommand(
			{ url: "http://x.test/", setup: "bad.mjs" },
			{ version: "0", cwd, launch: fake([]), stderr: (t) => log.push(t) }
		);
		expect(code).toBe(1);
		expect(log.join()).toContain("`states` is a list of { name, setup(page) }");
	});
});
