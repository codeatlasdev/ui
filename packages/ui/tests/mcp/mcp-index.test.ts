import { describe, expect, it } from "bun:test";
import { mcpBuilt, useMcpServer } from "./mcp-server";

// search_ui, list_facets and get_related over the real stdio server: needs `bun run build` (dist/bin + dist/demos.json).
const built = mcpBuilt("demos.json");

describe.skipIf(!built)("ca-ui-mcp index tools", () => {
	const { call, toolNames } = useMcpServer();

	it("registers the three tools", async () => {
		const tools = await toolNames();
		for (const t of ["search_ui", "list_facets", "get_related"]) expect(tools).toContain(t);
	});

	it("search_ui applies words and filters and states the match count", async () => {
		const { error, text: answer } = await call("search_ui", {
			query: "fade",
			filters: { kind: ["motion"] },
			limit: 3,
		});
		expect(error).toBe(false);
		// The components that cover the words come first (#2439), then the demos.
		const text = answer.slice(answer.search(/^\d+ match/m));
		const [head, ...lines] = text.split("\n");
		expect(head).toMatch(/^\d+ matche?s?$/);
		expect(lines.length).toBeLessThanOrEqual(3);
		for (const l of lines) expect(l).toMatch(/^#\d+ .+ — motion\/.+ — /);
	});

	it("search_ui answers no match with an error", async () => {
		const { error, text } = await call("search_ui", { query: "zzzqqq" });
		expect(error).toBe(true);
		expect(text).toStartWith("No entry matches.");
		expect(text).toContain("list_components");
	});

	it("list_facets lists values with counts, never industry", async () => {
		const { error, text } = await call("list_facets");
		expect(error).toBe(false);
		expect(text).toMatch(/^kind: .*component \(\d+\)/m);
		expect(text).toMatch(/^style: /m);
		expect(text).not.toMatch(/^industry/m);
	});

	it("list_facets narrows with the selection", async () => {
		const { text } = await call("list_facets", { filters: { kind: ["motion"] } });
		expect(text).toMatch(/^subtype: .*motion\/text \(\d+\)/m);
		expect(text).toMatch(/^kind: .*component \(\d+\)/m);
	});

	it("get_related returns other entries and rejects an unknown id", async () => {
		const found = await call("search_ui", { query: "fade", limit: 1 });
		const id = found.text.match(/^#(\d+)/m)?.[1] as string;
		const rel = await call("get_related", { id: `#${id}` });
		expect(rel.error).toBe(false);
		expect(rel.text).not.toContain(`#${id} `);
		expect((await call("get_related", { id: "nope" })).error).toBe(true);
	});
});
