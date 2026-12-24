import { describe, expect, it } from "bun:test";
import { mcpBuilt, useMcpServer } from "./mcp-server";

// list_concepts and get_concept over the real stdio server: needs `bun run build` (dist/bin + dist/guides.json).
const built = mcpBuilt("guides.json");

describe.skipIf(!built)("ca-ui-mcp concepts", () => {
	const { call } = useMcpServer();

	it("lists every concept with its review date", async () => {
		const { error, text } = await call("list_concepts");
		expect(error).toBe(false);
		expect(text).toContain("- evidence:");
		expect(text).toContain("- viewport:");
		for (const line of text.split("\n")) expect(line).toMatch(/\(reviewed \d{4}-\d{2}-\d{2}\)/);
	});

	it("returns a concept with its claims scoped and its limits dated", async () => {
		for (const id of ["viewport", "concepts/viewport", "Screens that fit the window"]) {
			const { error, text } = await call("get_concept", { id });
			expect(error).toBe(false);
			expect(text).toContain("# Screens that fit the window");
			expect(text).toContain("Scope:");
			expect(text).toContain("## Limits");
			expect(text).toContain("Last reviewed ");
			expect(text).toContain("Does not support:");
		}
	});

	it("names the known concepts when the id is wrong", async () => {
		const { error, text } = await call("get_concept", { id: "nope" });
		expect(error).toBe(true);
		expect(text).toContain("viewport");
	});
});
