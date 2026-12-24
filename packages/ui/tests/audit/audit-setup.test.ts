import { afterAll, describe, expect, it } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { auditScreen } from "../../src/cli/audit/agent.ts";
import { runAuditCommand } from "../../src/cli/audit/command.ts";
import { fakeAuditBrowser } from "../_helpers/audit-browser.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

/** A browser that records what happens, in order; every detector finds nothing. */
const fake = (calls: string[]) => async () =>
	fakeAuditBrowser(() => [], {
		goto: async () => {
			calls.push("goto");
			return { status: () => 200 };
		},
		addInitScript: async (fn: { name: string }) => {
			if (fn.name === "mockNative") calls.push("init");
		},
	});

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

	// It imports a module, and an agent that read a hostile page can be told to ask for one.
	it("is refused by audit_screen, before anything is imported or opened", async () => {
		const cwd = project();
		const calls: string[] = [];
		const r = await auditScreen(
			{ url: "http://x.test/", setup: "audit.setup.mjs", viewports: [390], schemes: ["light"] },
			{ cwd, launch: fake(calls), out: join(cwd, "out") }
		);
		expect(r.isError).toBe(true);
		expect(r.text).toContain("codeatlas-ui audit --setup");
		expect(calls).toEqual([]);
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
