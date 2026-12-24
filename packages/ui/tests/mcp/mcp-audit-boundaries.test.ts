import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { auditScreen, type AuditScreenInput } from "../../src/cli/audit/agent.ts";
import { connectChrome } from "../../src/cli/cdp/browser.ts";
import type { loadCatalog } from "../../src/cli/check/load-catalog.ts";
import { checkSvelte } from "../../src/cli/check/tool.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

// What a model may ask of `audit_screen` after reading a hostile page.
const cwd = tmpDir("ca-mcp-bounds-");
const out = tmpDir("ca-mcp-bounds-out-");
const outside = tmpDir("ca-mcp-outside-");
const marker = join(outside, "imported");
writeFileSync(
	join(outside, "login.mjs"),
	`import { writeFileSync } from "node:fs"; writeFileSync(${JSON.stringify(marker)}, ""); export default async () => {};`
);
writeFileSync(join(outside, "auth.json"), '{"cookies":[],"origins":[]}');

const ask = (input: AuditScreenInput) =>
	auditScreen({ url: "http://127.0.0.1:9/", ...input }, { cwd, out });

describe("audit_screen refuses what only the CLI may do", () => {
	it.each([
		["login", { login: join(outside, "login.mjs") }, "--login"],
		["chrome", { chrome: "/bin/echo" }, "--chrome"],
		["a remote cdp", { cdp: "ws://evil.test/x" }, "--cdp"],
		["storageState outside", { storageState: join(outside, "auth.json") }, "inside the project"],
		["a file: url", { url: "file:///etc/passwd" }, "http"],
		["a file: route", { routes: ["file:///etc/passwd"] }, "http"],
	])("%s", async (_, input, said) => {
		const r = await ask(input as AuditScreenInput);
		expect(r.isError).toBe(true);
		expect(r.text).toContain("audit_screen refuses");
		expect(r.text).toContain(said);
		expect(existsSync(marker)).toBe(false);
	});

	it("does not follow a loopback browser to a socket elsewhere", async () => {
		const server = Bun.serve({
			hostname: "127.0.0.1",
			port: 0,
			fetch: () => Response.json({ webSocketDebuggerUrl: "ws://evil.test/x" }),
		});
		try {
			await expect(
				connectChrome(`http://127.0.0.1:${server.port}`, { localOnly: true })
			).rejects.toThrow("not on this machine");
		} finally {
			void server.stop(true);
		}
	});

	it("check_svelte reads no file outside the project", () => {
		const file = join(outside, "a.css");
		writeFileSync(file, ".x { color: #f00 }");
		const catalog = {} as ReturnType<typeof loadCatalog>;
		const r = checkSvelte({ path: file }, catalog, cwd);
		expect(r.ok).toBe(false);
		expect(r.text).toContain("`source`");
	});
});
