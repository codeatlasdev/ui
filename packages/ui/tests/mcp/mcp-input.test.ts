import { describe, expect, it } from "bun:test";
import { mcpBuilt, useMcpServer } from "./mcp-server.ts";

// #2184: an agent recovers from a wrong call only when the answer says what was wrong and what is right.
describe.skipIf(!mcpBuilt("demos.json", "atlas.json"))("ca-ui-mcp answers a wrong input", () => {
	const { client, call } = useMcpServer();

	it("every tool refuses an argument it does not have, naming the ones it takes", async () => {
		const { tools } = await client.listTools();
		for (const { name, inputSchema } of tools) {
			const r = await call(name, { nopeArg: 1 });
			expect(r.error).toBe(true);
			expect(r.text).toContain('unknown argument "nopeArg"');
			for (const arg of Object.keys(inputSchema.properties ?? {})) expect(r.text).toContain(arg);
			expect(inputSchema.additionalProperties).toBe(false);
		}
	});

	it("suggests the nearest real name for a typo", async () => {
		const near: [tool: string, args: Record<string, unknown>, want: string][] = [
			["get_component", { name: "Buton" }, "Button"],
			["get_export", { name: "setLocal" }, "setLocale"],
			["get_export", { name: "defineTeme" }, "defineTheme"],
			["list_parts", { component: "Dialgo" }, "Dialog"],
			["get_guide", { name: "inputs/buton" }, "inputs/button"],
			["get_term", { id: "swis-style" }, "DS001 Swiss Style"],
			["list_components", { query: "Buton" }, "Button"],
			["search_tokens", { query: "--ca-radius-mdd" }, "--ca-radius-md"],
			["search_demos", { query: "Buton" }, "Button"],
		];
		for (const [tool, args, want] of near) expect((await call(tool, args)).text).toContain(want);
	});

	it("points at the tool that has the name", async () => {
		expect((await call("get_component", { name: "toast" })).text).toContain("get_export");
		expect((await call("get_export", { name: "Button" })).text).toContain("get_component");
	});

	it("get_demo reads every id the searches return, four digits included", async () => {
		for (const ids of [["5000"], ["#5069"], ["12"], ["#012"]])
			expect((await call("get_demo", { ids })).error).toBe(false);
	});
});
