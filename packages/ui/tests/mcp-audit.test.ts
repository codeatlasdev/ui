import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

// audit_screen over the real stdio server, the part that needs no browser (#1582): needs `bun run build`.
// The rendered part is `mcp-audit.e2e.ts`.
const bin = join(import.meta.dir, "../dist/bin/ca-ui-mcp.js");

describe.skipIf(!existsSync(bin))("ca-ui-mcp audit_screen, schema", () => {
	const client = new Client({ name: "test", version: "0.0.0" });
	beforeAll(async () => {
		await client.connect(new StdioClientTransport({ command: "node", args: [bin] }));
	}, 30_000);
	afterAll(() => client.close());

	it("is registered with url, routes, viewports and schemes", async () => {
		const tool = (await client.listTools()).tools.find((t) => t.name === "audit_screen");
		expect(tool).toBeDefined();
		expect(Object.keys(tool?.inputSchema.properties ?? {}).sort()).toEqual([
			"routes",
			"schemes",
			"url",
			"viewports",
		]);
		expect(tool?.inputSchema.required).toEqual(["url"]);
		expect(tool?.description).toContain("never critiqued");
	}, 30_000);

	it("rejects what is not a URL, a width or a scheme before any browser starts", async () => {
		for (const arguments_ of [
			{ url: "not a url" },
			{ url: "http://localhost:1", viewports: [10] },
			{ url: "http://localhost:1", schemes: ["sepia"] },
		]) {
			const res = (await client
				.callTool({ name: "audit_screen", arguments: arguments_ })
				.catch((e: Error) => ({ isError: true, content: [{ text: e.message }] }))) as {
				isError?: boolean;
			};
			expect(res.isError).toBe(true);
		}
	}, 30_000);
});
