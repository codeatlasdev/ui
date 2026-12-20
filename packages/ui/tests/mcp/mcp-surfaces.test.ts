import { describe, expect, it } from "bun:test";
import { mcpBuilt, useMcpServer } from "./mcp-server";

// list_surfaces over the real stdio server: needs `bun run build` (dist/bin + dist/surfaces.json).
describe.skipIf(!mcpBuilt("surfaces.json"))("ca-ui-mcp list_surfaces", () => {
	const server = useMcpServer();
	const call = (args: Record<string, unknown> = {}) => server.call("list_surfaces", args);

	it("is registered", async () => {
		expect(await server.toolNames()).toContain("list_surfaces");
	});

	it("lists all nine styles with their blur, from materials.css", async () => {
		const { error, text } = await call();
		expect(error).toBe(false);
		for (const id of [
			"glass",
			"frosted",
			"solid",
			"flat",
			"outlined",
			"neumorphic",
			"clay",
			"tonal",
			"chrome",
		])
			expect(text).toContain(id);
		expect(text).toContain("solid (package default): blur none");
		expect(text).toContain("frosted: blur reduced");
		expect(text).toContain("chrome: blur full");
	});

	it("filters by id, token and recipe, forgiving case and separators", async () => {
		expect((await call({ query: "Neumorphic" })).text).toMatch(/^neumorphic: blur none/);
		expect((await call({ query: "--ca-overlay-blur" })).text).toContain("frosted");
		const brutalism = (await call({ query: "brutalism" })).text;
		expect(brutalism).toContain("outlined");
		expect(brutalism).not.toMatch(/^clay:/m);
	});

	it("marks the per-platform guidance as an inference and points at feature detection", async () => {
		const { text } = await call({ query: "solid" });
		expect(text).toContain("[INFERENCE: validate with feature detection]");
		expect(text).toContain("WebKitGTK");
		expect(text).toContain("CSS.supports");
	});

	it("answers an unknown query with an error that lists the styles", async () => {
		const { error, text } = await call({ query: "zzz-nope" });
		expect(error).toBe(true);
		expect(text).toContain("Styles: glass, frosted, solid");
	});
});

describe.skipIf(!mcpBuilt("surfaces.json", "demos.json"))("ca-ui-mcp search_demos names", () => {
	const server = useMcpServer();
	const search = async (query: string) => (await server.call("search_demos", { query })).text;

	it("finds a motion by canonical name, alias and partial name, case-insensitively", async () => {
		for (const q of ["Fade rise", "SUBIR COM FADE", "fade up", "rise"])
			expect((await search(q)).split("\n")[0]).toMatch(/^#256 Fade rise /);
	});

	it("ranks a name match before demos that only mention the words", async () => {
		// "card" is in the summary, tags and components of many demos; the alias "Fade up" must still win.
		const lines = (await search("fade up card")).split("\n");
		expect(lines[0]).toMatch(/^#256 /);
		expect(lines.length).toBeGreaterThan(1);
	});
});
