import { afterAll, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { AuditArgs } from "../../src/cli/audit/command-types.ts";
import { runAuditCommand } from "../../src/cli/audit/command.ts";
import { fakeAuditBrowser } from "../_helpers/audit-browser.ts";

// #2611: `audit --all` audits every static route, past the cap of the changed ones.
const app = mkdtempSync(join(tmpdir(), "ca-audit-all-"));
afterAll(() => rmSync(app, { recursive: true, force: true }));

const pages = Array.from({ length: 12 }, (_, i) => `/p${String(i).padStart(2, "0")}`);
for (const route of [...pages, "/orders/[id]"]) {
	const file = join(app, "src/routes", route, "+page.svelte");
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, "<h1>x</h1>");
}
execFileSync("git", ["init", "-q"], { cwd: app });

async function run(args: Partial<AuditArgs>) {
	const out: string[] = [];
	const err: string[] = [];
	const code = await runAuditCommand(
		{ url: "http://x.test/", viewports: "390", schemes: "light", format: "json", ...args },
		{
			version: "0",
			cwd: app,
			stdout: (t) => out.push(t),
			stderr: (t) => err.push(t),
			launch: async () =>
				fakeAuditBrowser((name) => (/InPage$|auditLayout/.test(name) ? [] : { findings: [] })),
		}
	);
	return { code, out: out.join("\n"), err: err.join("\n") };
}

describe("audit --all (#2611)", () => {
	it("audits every static route and lists a page with a parameter as skipped", async () => {
		const { code, out, err } = await run({ all: true });
		const report = JSON.parse(out);
		expect(report.routes.map((r: { route: string }) => r.route)).toEqual(pages);
		expect(report.skipped).toEqual(["/orders/[id]"]);
		expect(err).toContain("12 routes");
		expect(err.indexOf("12 routes")).toBeLessThan(err.indexOf("auditing /p00"));
		expect(err).toContain("/orders/[id]");
		expect(code).toBe(0);
	});

	it("is a usage error with routes, and says what to run", async () => {
		const { code, err } = await run({ all: true, routes: ["/p00"] });
		expect(code).toBe(1);
		expect(err).toContain("codeatlas-ui audit [url] --all");
		expect(err).not.toContain("auditing");
	});
});
