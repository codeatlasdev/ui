import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// #1586, #1596: the Claude Code plugin and the marketplace in this repository, checked by the real `claude`: both
// validate, and a marketplace add and plugin install in a temporary config directory (never ~/.claude) loads every
// component. Skipped, with the reason, when the binary is not on PATH.

const ROOT = join(import.meta.dir, "../../..");
const version = JSON.parse(readFileSync(join(ROOT, "packages/ui/package.json"), "utf8")).version;
const has = Bun.which("claude") !== null;
const made: string[] = [];
afterAll(() => {
	for (const d of made) rmSync(d, { recursive: true, force: true });
});
const claude = (args: string[], config?: string) => {
	const r = Bun.spawnSync(["claude", ...args], {
		cwd: ROOT,
		env: { ...process.env, ...(config ? { CLAUDE_CONFIG_DIR: config } : {}) },
	});
	return { code: r.exitCode, out: r.stdout.toString() + r.stderr.toString() };
};

describe.skipIf(!has)("claude plugin (the claude binary is not installed: skipped)", () => {
	it("validates the plugin directory", () => {
		const r = claude(["plugin", "validate", "plugins/codeatlas-ui"]);
		expect(r.out).toContain("Validation passed");
		expect(r.code).toBe(0);
	}, 60_000);

	it("validates the marketplace at the repository root", () => {
		const r = claude(["plugin", "validate", "."]);
		expect(r.out).toContain("Validation passed");
		expect(r.code).toBe(0);
	}, 60_000);

	it("installs from the marketplace at the package version, with every component", () => {
		const config = mkdtempSync(join(tmpdir(), "ca-claude-plugin-"));
		made.push(config);
		expect(claude(["plugin", "marketplace", "add", ROOT], config).code).toBe(0);
		expect(claude(["plugin", "install", "codeatlas-ui@codeatlas"], config).code).toBe(0);
		const list = JSON.parse(claude(["plugin", "list", "--json"], config).out) as {
			id: string;
			version: string;
			mcpServers: Record<string, { args: string[] }>;
		}[];
		const ours = list.find((p) => p.id === "codeatlas-ui@codeatlas");
		expect(ours?.version).toBe(version);
		expect(ours?.mcpServers["codeatlas-ui"].args).toEqual([
			"-y",
			"-p",
			`@codeatlasdev/ui@${version}`,
			"ca-ui-mcp",
		]);
		const details = claude(["plugin", "details", "codeatlas-ui"], config).out;
		expect(details).toContain(
			"Skills (5)  ca-audit, ca-build-screen, codeatlas-dx, codeatlas-ui, codeatlas-writing"
		);
		expect(details).toContain("Agents (1)  ca-ui-reviewer");
		expect(details).toContain("Hooks (3)  SessionStart, PostToolUse, Stop");
		expect(details).toContain("MCP servers (1)  codeatlas-ui");
	}, 90_000);
});
