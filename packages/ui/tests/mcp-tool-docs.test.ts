import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// #1688: the MCP server's registry is the one list of tools. The docs table lists exactly those, and every
// other place that names tools (AGENTS.md, the consumer guide, the copy-paste prompt) names only real ones.
const ROOT = join(import.meta.dir, "../../..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

const registered = [
	...read("packages/ui/bin/ca-ui-mcp.ts").matchAll(/registerTool\(\s*"([a-z_]+)"/g),
].map((m) => m[1]);
const TOOL = /\b((?:get|list|search|check|report|audit)_[a-z_]+)\b/g;
const named = (text: string) => [...new Set([...text.matchAll(TOOL)].map((m) => m[1]))];

describe("MCP tool lists (#1688)", () => {
	it("the server registers tools", () => {
		expect(registered.length).toBeGreaterThan(20);
	});

	it("the AI agents page has one row per registered tool, no more", () => {
		const page = read("site/src/content/docs/getting-started/ai-agents.mdx");
		const rows = [...page.matchAll(/^\| `([a-z_]+)` \|/gm)].map((m) => m[1]);
		expect([...rows].sort()).toEqual([...registered].sort());
	});

	for (const file of [
		"AGENTS.md",
		"docs/library-guide.md",
		"packages/ui/src/cli/agent-guide.ts",
		"site/src/data/agent-prompt.ts",
	]) {
		it(`${file} names only registered tools`, () => {
			const unknown = named(read(file)).filter((t) => !registered.includes(t));
			expect(unknown).toEqual([]);
		});
	}
});
