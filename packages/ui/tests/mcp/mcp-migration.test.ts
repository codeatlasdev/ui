import { describe, expect, it } from "bun:test";
import { mcpBuilt, useMcpServer } from "./mcp-server";

// get_migration over the real stdio server: needs `bun run build` (dist/bin + dist/migrations.json).
describe.skipIf(!mcpBuilt("migrations.json"))("ca-ui-mcp get_migration (#382)", () => {
	const server = useMcpServer();
	const call = (args: Record<string, unknown>) => server.call("get_migration", args);

	it("2 -> 4 lists the changes of 3.0.0 and 4.0.0 with their codemod verdict, not 2.0.0", async () => {
		const { error, text } = await call({ from: 2, to: 4 });
		expect(error).toBe(false);
		expect(text).toContain("v3-grid-columns");
		expect(text).toContain("v4-selectable-class");
		expect(text).not.toContain("v2-modal-overlay-dialog");
		expect(text).toContain("**migrate**: partial");
	});

	it("`to` defaults to the newest major", async () => {
		expect((await call({ from: 3 })).text).toContain("v4-appshell-main-landmark");
	});

	it("rejects a range that is empty or backwards", async () => {
		const r = await call({ from: 4, to: 2 });
		expect(r.error).toBe(true);
		expect(r.text).toContain("from");
	});
});
