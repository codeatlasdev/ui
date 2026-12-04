import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { chromium } from "playwright";
import { serveFixtureApp } from "./fixtures/audit-app.ts";

// #1582: `audit_screen` through the protocol, on the fixture app of `audit.e2e.ts`. Needs `bun run build`
// (dist/bin) and Playwright's Chromium: without either the suite is skipped with the reason.
const PKG = join(import.meta.dir, "..");
const bin = join(PKG, "dist/bin/ca-ui-mcp.js");
const reason = !existsSync(bin)
	? "dist/bin/ca-ui-mcp.js is missing: run `bun run build` in packages/ui"
	: !existsSync(chromium.executablePath())
		? "Playwright's Chromium is not installed: run `bunx playwright install chromium`"
		: "";
if (reason) console.warn(`mcp-audit.e2e: skipped, ${reason}`);

describe.skipIf(reason !== "")("ca-ui-mcp audit_screen (#1582)", () => {
	const app = serveFixtureApp();
	const client = new Client({ name: "test", version: "0.0.0" });
	beforeAll(async () => {
		// cwd: where the server looks for `playwright`, like a project that has it installed.
		await client.connect(new StdioClientTransport({ command: "node", args: [bin], cwd: PKG }));
	});
	afterAll(async () => {
		await client.close();
		app.stop();
	});

	const call = async (args: Record<string, unknown>) => {
		const res = (await client.callTool({ name: "audit_screen", arguments: args })) as {
			isError?: boolean;
			content: { text: string }[];
		};
		return { error: res.isError === true, text: res.content[0]?.text ?? "" };
	};

	it("returns the finding in action language, with where and the screenshot paths", async () => {
		const { error, text } = await call({
			url: app.url,
			routes: ["/clean", "/glued-fields"],
			viewports: [390],
			schemes: ["light"],
		});
		expect(error).toBe(false);
		expect(text).toContain("/clean");
		expect(text).toContain("✓ pass: /clean");
		expect(text).toContain("[error] tight-stack on /glued-fields at 390 light");
		expect(text).toContain("Where: #b");
		expect(text).toContain("Found: fields of");
		expect(text).toContain("Fix: Leave the spacing to `FormSection`");
		const shots = text.match(/^\S+\.png$/gm) ?? [];
		expect(shots.length).toBeGreaterThanOrEqual(4);
		for (const p of shots) expect(existsSync(p)).toBe(true);
		const report = text.match(/Full report: (\S+report\.json)/)?.[1] ?? "";
		expect(JSON.parse(readFileSync(report, "utf8")).findings[0].rule).toBe("tight-stack");
	}, 120_000);

	it("says a route did not render and judges nothing on it", async () => {
		const { error, text } = await call({
			url: app.url,
			routes: ["/boom"],
			viewports: [390],
			schemes: ["light"],
		});
		expect(error).toBe(true);
		expect(text).toContain("/boom could not render: HTTP 500");
		expect(text).toContain("Nothing on it was judged");
		expect(text).not.toContain("Fix:");
	}, 120_000);
});
