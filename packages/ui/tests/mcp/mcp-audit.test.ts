import { describe, expect, it } from "bun:test";
import { mcpBuilt, useMcpServer } from "./mcp-server";

// audit_screen over the real stdio server, the part that needs no browser (#1582): needs `bun run build`.
// The rendered part is `mcp-audit.e2e.ts`.
describe.skipIf(!mcpBuilt())("ca-ui-mcp audit_screen, schema", () => {
	const { client } = useMcpServer();

	it("is registered with url, routes, viewports, schemes, the session inputs, runtimeAllow, tap and the browser", async () => {
		const tool = (await client.listTools()).tools.find((t) => t.name === "audit_screen");
		expect(tool).toBeDefined();
		expect(Object.keys(tool?.inputSchema.properties ?? {}).sort()).toEqual([
			"browser",
			"cdp",
			"chrome",
			"detectors",
			"headers",
			"login",
			"routes",
			"runtimeAllow",
			"schemes",
			"setup",
			"storageState",
			"tap",
			"url",
			"viewports",
		]);
		// `url` may be left out in an Atlas project (#1810).
		expect(tool?.inputSchema.required ?? []).toEqual([]);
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
