import { describe, expect, it } from "bun:test";
import { mcpBuilt, useMcpServer } from "./mcp-server";

// list_parts over the real stdio server: needs `bun run build` (dist/bin + dist/parts.json).
describe.skipIf(!mcpBuilt("parts.json"))("ca-ui-mcp list_parts (#381)", () => {
	const server = useMcpServer();
	const call = (args: Record<string, unknown> = {}) => server.call("list_parts", args);

	it("lists a component's stable parts, variables and data attributes", async () => {
		const { error, text } = await call({ component: "Progress" });
		expect(error).toBe(false);
		expect(text).toContain("ca-progress");
		expect(text).toContain("data-size");
		const card = (await call({ component: "card" })).text;
		expect(card).toContain("--ca-card-gap");
	});

	it("marks internal parts apart and states the naming rule", async () => {
		const { text } = await call({ component: "Spinner" });
		expect(text).toMatch(/Internal \(may change in any release\): `ca-spin`/);
		expect(text).toMatch(/Stable parts:[^\n]*`ca-spinner`/);
		expect(text).toContain("breaking change");
	});

	it("answers for a shipped style sheet by its short name (#1808)", async () => {
		const { error, text } = await call({ component: "prose" });
		expect(error).toBe(false);
		expect(text).toMatch(/## styles\/prose\.css \(@codeatlasdev\/ui\/styles\/global\.css\)/);
		expect(text).toMatch(/Stable parts:[^\n]*`ca-code`[^\n]*`ca-prose`[^\n]*`ca-table-wrap`/);
		expect((await call({ component: "styles/text.css" })).text).toContain("`ca-clamp`");
	});

	it("lists a style sheet's variables and data attributes (#1837)", async () => {
		const { text } = await call({ component: "static" });
		expect(text).toContain("--ca-mk-gap");
		expect(text).toContain("data-tone");
	});

	it("without a component lists every component with its part count", async () => {
		const { text } = await call();
		expect(text).toMatch(/^Button: \d+ parts/m);
	});

	it("names near matches for an unknown component", async () => {
		const { error, text } = await call({ component: "Buton" });
		expect(error).toBe(true);
		expect(text).toContain("No component");
	});
});
