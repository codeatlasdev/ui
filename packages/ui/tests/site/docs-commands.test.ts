import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { HELP } from "../../src/cli/main/help.ts";
import { COMMAND_NAMES } from "../../src/cli/main/run.ts";
import { registeredTools } from "../mcp/mcp-source.ts";

// Every `codeatlas-ui <command>` and every MCP tool name the docs, the landing, AGENTS.md and the skill show in code
// must exist: an agent runs what it reads, and a command or tool that is not there sends it into a retry loop. The
// two lists come from the sources (the CLI's commands and the MCP server's registerTool calls), not from dist.
const ROOT = join(import.meta.dir, "../../../..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

const COMMANDS = new Set(COMMAND_NAMES);
// HELP lists each command in its first block, two spaces in: the list a person reads must be the one that runs.
const helped = (HELP.split("\nOptions:")[0] ?? "").match(/^ {2}[a-z][a-z-]*(?=\s)/gm) ?? [];
const TOOLS = new Set(registeredTools());
const TOOL = /^(?:get|search|list|check|audit|render|explain|report)_[a-z]+(?:_[a-z]+)*/;

function files(dir: string, ext: RegExp): string[] {
	return readdirSync(join(ROOT, dir)).flatMap((name) => {
		const p = join(dir, name);
		return statSync(join(ROOT, p)).isDirectory() ? files(p, ext) : ext.test(name) ? [p] : [];
	});
}

/** Inline code spans and fenced blocks of a markdown/MDX file, or the <code> and <pre> of an .astro page. */
function codeOf(text: string, astro: boolean): { inline: string[]; blocks: string[] } {
	if (astro) {
		return {
			inline: [...text.matchAll(/<code>([^<]*)<\/code>/g)].map((m) => m[1]),
			blocks: [...text.matchAll(/`([^`]*)`/g)].map((m) => m[1]),
		};
	}
	const blocks = [...text.matchAll(/^```[^\n]*\n([\s\S]*?)^```/gm)].map((m) => m[1]);
	const prose = text.replace(/^```[^\n]*\n[\s\S]*?^```/gm, "");
	return { inline: [...prose.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]), blocks };
}

function cited(text: string, astro: boolean): { commands: string[]; tools: string[] } {
	const { inline, blocks } = codeOf(text, astro);
	const commands = [...inline, ...blocks].flatMap((c) =>
		[...c.matchAll(/(?:^|[\s/])codeatlas-ui ([a-z][a-z-]*)/g)].map((m) => m[1])
	);
	const tools = inline.flatMap((c) => c.match(TOOL)?.[0] ?? []);
	return { commands, tools };
}

const SOURCES = [
	...files("site/src/content/docs", /\.mdx?$/),
	...files("site/src/pages", /\.astro$/),
	...files(".agents/skills", /\.md$/),
	"AGENTS.md",
	"docs/library-guide.md",
	"docs/component-css.md",
	"README.md",
];

describe("commands and MCP tools named in the docs exist", () => {
	it("HELP lists exactly the commands the binary runs", () => {
		expect(helped.map((c) => c.trim()).sort()).toEqual([...COMMANDS].sort());
	});

	it("reads both lists from the sources", () => {
		expect(COMMANDS.has("check")).toBe(true);
		expect(COMMANDS.has("audit")).toBe(true);
		expect(TOOLS.has("get_component")).toBe(true);
		expect(TOOLS.has("audit_screen")).toBe(true);
	});

	it("finds only what is shown as code", () => {
		const md =
			"The `codeatlas-ui` skill. Run `codeatlas-ui check src` or `get_migration({ from: 4 })`.\n```bash\nnpx -y -p @codeatlasdev/ui codeatlas-ui audit http://x\n```\n";
		expect(cited(md, false)).toEqual({ commands: ["check", "audit"], tools: ["get_migration"] });
	});

	it("every command and tool cited is real", () => {
		const missing: string[] = [];
		for (const file of SOURCES) {
			const { commands, tools } = cited(read(file), file.endsWith(".astro"));
			for (const c of commands)
				if (!COMMANDS.has(c))
					missing.push(`${relative(ROOT, join(ROOT, file))}: codeatlas-ui ${c}`);
			for (const t of tools)
				if (!TOOLS.has(t)) missing.push(`${relative(ROOT, join(ROOT, file))}: MCP ${t}`);
		}
		expect(missing).toEqual([]);
	});
});
