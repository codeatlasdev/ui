import { describe, expect, it } from "bun:test";
import { mcpBuilt, useMcpServer } from "./mcp-server";

// get_style over the real stdio server: needs `bun run build` (dist/bin + dist/styles.json).
describe.skipIf(!mcpBuilt("styles.json"))("ca-ui-mcp get_style (#583)", () => {
	const server = useMcpServer();
	const call = (args: Record<string, unknown> = {}) => server.call("get_style", args);

	it("is registered", async () => {
		expect(await server.toolNames()).toContain("get_style");
	});

	it("without a name returns the digest of all six styles", async () => {
		const { error, text } = await call();
		expect(error).toBe(false);
		for (const id of ["swiss", "editorial", "brutalism", "sketchbook", "glassmorphism", "terminal"])
			expect(text).toContain(`designStyle("${id}")`);
	});

	it("returns a style by id or by title, forgiving case and separators", async () => {
		for (const name of ["brutalism", "Brutalism", "BRUTALISM"]) {
			const { error, text } = await call({ name });
			expect(error).toBe(false);
			expect(text).toContain("# Brutalism");
			expect(text).toContain('designStyle("brutalism")');
			expect(text).toContain("## Accessibility pitfalls");
			expect(text).toContain("Scope:");
			expect(text).toContain("## Limits");
		}
	});

	it("answers an unknown style with an error that lists the ids", async () => {
		const { error, text } = await call({ name: "zzz-nope" });
		expect(error).toBe(true);
		expect(text).toContain("swiss");
		expect(text).toContain("terminal");
	});
});
