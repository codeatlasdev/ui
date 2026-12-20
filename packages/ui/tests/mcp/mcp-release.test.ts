import { describe, expect, it } from "bun:test";
import { mcpBuilt, useMcpServer } from "./mcp-server";

// get_release over the real stdio server: needs `bun run build` (dist/bin + dist/releases.json).
describe.skipIf(!mcpBuilt("releases.json"))("ca-ui-mcp get_release (#620)", () => {
	const server = useMcpServer();
	const call = (args: Record<string, unknown> = {}) => server.call("get_release", args);

	it("is registered", async () => {
		expect(await server.toolNames()).toContain("get_release");
	});

	it("without a version returns the digest, newest first, each release linking its file", async () => {
		const { error, text } = await call();
		expect(error).toBe(false);
		expect(text.indexOf("## 4.6.0")).toBeLessThan(text.indexOf("## 4.5.0"));
		expect(text).toContain("/llms/changelog/4.6.0.txt");
	});

	it("returns a release by version, forgiving a leading v and the tag form", async () => {
		for (const version of ["4.6.0", "v4.6.0", "@codeatlasdev/ui@4.6.0"]) {
			const { error, text } = await call({ version });
			expect(error).toBe(false);
			expect(text).toContain("# @codeatlasdev/ui 4.6.0");
			expect(text).toContain("Conditions:");
			expect(text).toContain("## All changes");
			expect(text).toMatch(/https:\/\/github\.com\/codeatlasdev\/ui\/pull\/\d+/);
		}
	});

	it("a release with no post is still answered, from its changelog", async () => {
		const { error, text } = await call({ version: "4.5.0" });
		expect(error).toBe(false);
		expect(text).toContain("4.5.0");
		expect(text).toContain("## Upgrade");
	});

	it("answers an unknown version with an error that lists the versions", async () => {
		const { error, text } = await call({ version: "9.9.9" });
		expect(error).toBe(true);
		expect(text).toContain("4.6.0");
	});
});
