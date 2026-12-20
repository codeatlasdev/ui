import { afterAll, describe, expect, it } from "bun:test";
import {
	copyFileSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	readlinkSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// #1586, #1596: the Claude Code plugin and the marketplace in this repository, checked by the real `claude`: both
// validate, and a marketplace add and plugin install in a temporary config directory (never ~/.claude) loads every
// component. Skipped, with the reason, when the binary is not on PATH.

const ROOT = join(import.meta.dir, "../../../..");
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

/**
 * What a user gets from `claude plugin marketplace add codeatlasdev/ui`: the marketplace entry of this repository
 * (`git-subdir` at the release tag, #1615) cloned into the cache, where Claude Code drops a symlink that leads outside
 * the plugin (`path escapes plugin directory`). The repository files (the plugin and `.agents/skills`, a symlink kept
 * as one) are committed to a temp git repository tagged with the entry's `ref`, and a copy of the real marketplace
 * points at it: only `url` changes, so the tag and the path are the ones a user's install resolves.
 */
function cachedMarketplace(): string {
	const repo = mkdtempSync(join(tmpdir(), "ca-plugin-repo-"));
	made.push(repo);
	const files = Bun.spawnSync(
		[
			"git",
			"ls-files",
			"-z",
			"--cached",
			"--others",
			"--exclude-standard",
			"plugins",
			".agents/skills",
		],
		{ cwd: ROOT }
	)
		.stdout.toString()
		.split("\0")
		.filter(Boolean);
	for (const f of files) {
		const from = join(ROOT, f);
		const to = join(repo, f);
		mkdirSync(dirname(to), { recursive: true });
		if (lstatSync(from).isSymbolicLink()) symlinkSync(readlinkSync(from), to);
		else copyFileSync(from, to);
	}
	const git = (...a: string[]) =>
		Bun.spawnSync(["git", "-c", "user.email=a@b", "-c", "user.name=n", ...a], { cwd: repo });
	git("init", "-q", ".");
	git("add", "-A");
	git("commit", "-qm", "plugin");
	const market = mkdtempSync(join(tmpdir(), "ca-plugin-market-"));
	made.push(market);
	mkdirSync(join(market, ".claude-plugin"));
	const real = JSON.parse(readFileSync(join(ROOT, ".claude-plugin/marketplace.json"), "utf8"));
	for (const p of real.plugins) {
		git("tag", p.source.ref);
		p.source.url = `file://${repo}`;
	}
	writeFileSync(join(market, ".claude-plugin/marketplace.json"), JSON.stringify(real));
	return market;
}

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

	it("installs the marketplace entry from its tag into the cache: version, MCP, every component, real files", () => {
		const config = mkdtempSync(join(tmpdir(), "ca-claude-plugin-"));
		made.push(config);
		const add = claude(["plugin", "marketplace", "add", cachedMarketplace()], config);
		expect(add.code, add.out).toBe(0);
		const r = claude(["plugin", "install", "codeatlas-ui@codeatlas"], config);
		expect(r.code, r.out).toBe(0);
		expect(r.out).not.toContain("without 1 link it can't keep");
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
		const cache = join(config, "plugins/cache/codeatlas/codeatlas-ui");
		const skills = join(cache, readdirSync(cache)[0], "skills");
		expect(readdirSync(skills).sort()).toEqual([
			"ca-audit",
			"ca-build-screen",
			"codeatlas-dx",
			"codeatlas-ui",
			"codeatlas-writing",
		]);
		for (const name of readdirSync(skills))
			expect(lstatSync(join(skills, name, "SKILL.md")).isFile()).toBe(true);
	}, 90_000);
});
