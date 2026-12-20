import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mcpBuilt, useMcpServer } from "./mcp-server";

// search_terms, get_term and get_reference over the real stdio server: needs `bun run build` (dist/bin + dist/atlas.json).
const built = mcpBuilt("atlas.json");
// One line per verified source: the count follows the data, so adding a source never breaks this suite (#1362).
const sources: number = JSON.parse(
	readFileSync(join(import.meta.dir, "../../../../site/src/data/evidence/references.json"), "utf8")
).references.length;

describe.skipIf(!built)("ca-ui-mcp design atlas", () => {
	const { call, toolNames } = useMcpServer();

	it("registers the three tools", async () => {
		const tools = await toolNames();
		for (const t of ["search_terms", "get_term", "get_reference"]) expect(tools).toContain(t);
	});

	it("search_terms finds a term and labels the scales heuristic", async () => {
		const { error, text } = await call("search_terms", { query: "swiss" });
		expect(error).toBe(false);
		expect(text).toContain("DS001 Swiss Style");
		expect(text).toContain("heuristic");
	});

	it("search_terms filters by category and reports a miss with the categories", async () => {
		const only = await call("search_terms", { category: "future ai" });
		expect(only.text).toContain("Future / AI");
		expect(only.text).not.toContain("DS001 ");
		const miss = await call("search_terms", { query: "zzzz-no-such-term" });
		expect(miss.error).toBe(true);
		expect(miss.text).toContain("Categories:");
	});

	it("get_term resolves id, slug and name, and keeps the caveats", async () => {
		for (const id of ["DS001", "swiss-style", "Swiss Style"]) {
			const { error, text } = await call("get_term", { id });
			expect(error).toBe(false);
			expect(text).toContain("# Swiss Style");
			expect(text).toContain("## Limits");
			expect(text).toContain("Last reviewed ");
			expect(text).toContain("Does not support:");
		}
		const miss = await call("get_term", { id: "swis" });
		expect(miss.error).toBe(true);
		expect(miss.text).toContain("DS001 Swiss Style");
	});

	it("get_reference returns the claim excerpt and the check date, and lists all sources", async () => {
		const one = await call("get_reference", { id: "e05" });
		expect(one.error).toBe(false);
		expect(one.text).toContain("Checked 2026-");
		expect(one.text).toContain("Excerpt:");
		expect(one.text).toContain("Does not support:");
		const all = await call("get_reference");
		expect(all.text.split("\n").length).toBe(sources);
		expect((await call("get_reference", { id: "Z99" })).error).toBe(true);
	});
});
