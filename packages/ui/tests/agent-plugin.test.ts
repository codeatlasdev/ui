import { afterAll, describe, expect, it } from "bun:test";
import {
	chmodSync,
	cpSync,
	existsSync,
	lstatSync,
	readdirSync,
	readFileSync,
	realpathSync,
	statSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { versionSteps } from "../../../scripts/release-meta.ts";
import { syncPlugin } from "../scripts/sync-plugin.ts";
import { filesUnder } from "../src/cli/agents/skills.ts";
import { agentProject, read, write } from "./agents-helpers";
import { cleanTmp, tmpDir } from "./tmp";

afterAll(cleanTmp);

const ROOT = resolve(import.meta.dir, "../../..");
const PLUGIN = join(ROOT, "plugins/codeatlas-ui");
const version = JSON.parse(readFileSync(join(ROOT, "packages/ui/package.json"), "utf8")).version;
const tree = (dir: string): Record<string, string> =>
	Object.fromEntries(filesUnder(dir).map((f) => [f, readFileSync(join(dir, f), "utf8")]));
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const frontmatter = (file: string): Record<string, unknown> =>
	Bun.YAML.parse(readFileSync(file, "utf8").match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? "") as Record<
		string,
		unknown
	>;

describe("Claude Code plugin: pinned to the package", () => {
	it("plugin.json names the package version (the release pins it: scripts/sync-plugin.ts)", () => {
		expect(json(join(PLUGIN, ".claude-plugin/plugin.json")).version).toBe(version);
	});

	it("starts the MCP server and the hook fallback from the same pinned version, naming the package", () => {
		const mcp = json(join(PLUGIN, ".mcp.json")).mcpServers["codeatlas-ui"];
		expect(mcp).toEqual({
			command: "npx",
			args: ["-y", "-p", `@codeatlasdev/ui@${version}`, "ca-ui-mcp"],
		});
		const script = readFileSync(join(PLUGIN, "hooks/check.sh"), "utf8");
		expect(script).toContain(`npx -y -p @codeatlasdev/ui@${version} codeatlas-ui check`);
		expect(script).not.toContain("bunx codeatlas-ui");
	});

	it("the sync rewrites a stale plugin to a new version and is a no-op the second time", () => {
		const copy = join(tmpDir("ca-plugin-"), "plugin");
		cpSync(PLUGIN, copy, { recursive: true, dereference: true });
		expect(syncPlugin("77.0.0", copy).sort()).toEqual([
			".claude-plugin/plugin.json",
			".mcp.json",
			"hooks/check.sh",
		]);
		expect(json(join(copy, ".claude-plugin/plugin.json")).version).toBe("77.0.0");
		expect(json(join(copy, ".mcp.json")).mcpServers["codeatlas-ui"].args[2]).toBe(
			"@codeatlasdev/ui@77.0.0"
		);
		expect(readFileSync(join(copy, "hooks/check.sh"), "utf8")).toContain(
			"@codeatlasdev/ui@77.0.0 codeatlas-ui"
		);
		expect(syncPlugin("77.0.0", copy)).toEqual([]);
	});

	it("the release runs the sync right after the version bump", () => {
		const steps = versionSteps().map((c) => c.join(" "));
		const bump = steps.indexOf("bun run version");
		const sync = steps.indexOf("bun packages/ui/scripts/sync-plugin.ts");
		expect(sync).toBeGreaterThan(bump);
	});
});

describe("Claude Code plugin: what it ships", () => {
	it("is listed by the marketplace at the repository root, which points at a plugin that exists", () => {
		const market = json(join(ROOT, ".claude-plugin/marketplace.json"));
		expect(market.name).toBe("codeatlas");
		expect(market.owner.name).toBeTruthy();
		const entry = market.plugins.find((p: { name: string }) => p.name === "codeatlas-ui");
		expect(entry.source).toBe("./plugins/codeatlas-ui");
		expect(json(join(ROOT, entry.source, ".claude-plugin/plugin.json")).name).toBe("codeatlas-ui");
		// plugin.json is the one place the version lives: a second number here would drift from it
		expect(entry.version).toBeUndefined();
		expect(existsSync(join(ROOT, ".claude-plugin/plugin.json"))).toBe(false);
	});

	it("carries every skill of the repository as real files (a symlink out of the plugin is dropped when cloned)", () => {
		const skills = join(PLUGIN, "skills");
		expect(lstatSync(skills).isDirectory()).toBe(true);
		expect(readdirSync(skills).sort()).toEqual([
			"ca-audit",
			"ca-build-screen",
			"codeatlas-dx",
			"codeatlas-ui",
			"codeatlas-writing",
		]);
		expect(tree(skills)).toEqual(tree(join(ROOT, ".agents/skills")));
	});

	it("has no symlink in the plugin or the marketplace, and every file stays inside the plugin after realpath", () => {
		const tracked = Bun.spawnSync(["git", "ls-files", "-s", "-z", "plugins", ".claude-plugin"], {
			cwd: ROOT,
		})
			.stdout.toString()
			.split("\0")
			.filter(Boolean);
		expect(tracked.length).toBeGreaterThan(0);
		expect(tracked.filter((l) => l.startsWith("120000"))).toEqual([]);
		const root = realpathSync(PLUGIN);
		const outside = filesUnder(PLUGIN).filter(
			(f) => !realpathSync(join(PLUGIN, f)).startsWith(`${root}/`)
		);
		expect(outside).toEqual([]);
		for (const f of filesUnder(PLUGIN))
			expect(lstatSync(join(PLUGIN, f)).isSymbolicLink(), f).toBe(false);
	});

	it("hooks: session start, after an edit and before the stop, each one command of check.sh with its --emit", () => {
		const { hooks } = json(join(PLUGIN, "hooks/hooks.json"));
		const command = (event: string) =>
			hooks[event].flatMap((g: { hooks: { command: string }[] }) => g.hooks.map((h) => h.command));
		expect(command("SessionStart")).toEqual([
			'"${CLAUDE_PLUGIN_ROOT}/hooks/check.sh" --emit claude-start',
		]);
		expect(command("PostToolUse")).toEqual([
			'"${CLAUDE_PLUGIN_ROOT}/hooks/check.sh" --changed --emit claude',
		]);
		expect(command("Stop")).toEqual([
			'"${CLAUDE_PLUGIN_ROOT}/hooks/check.sh" --changed --emit claude-stop',
		]);
		expect(hooks.PostToolUse[0].matcher).toBe("Edit|Write|MultiEdit");
		expect(hooks.SessionStart[0].matcher).toBe("startup");
		expect(statSync(join(PLUGIN, "hooks/check.sh")).mode & 0o111).not.toBe(0);
	});

	it("the reviewer subagent runs check_svelte and audit_screen and reports with the critique playbook, read-only", () => {
		const file = join(PLUGIN, "agents/ca-ui-reviewer.md");
		const fm = frontmatter(file);
		expect(fm.name).toBe("ca-ui-reviewer");
		expect(String(fm.description)).toStartWith("Use ");
		expect(String(fm.disallowedTools)).toMatch(/Edit.*Write/);
		const body = readFileSync(file, "utf8");
		for (const word of [
			"check_svelte",
			"audit_screen",
			"playbooks/critique.md",
			"proof gate",
			"Left open",
		])
			expect(body, word).toContain(word);
	});
});

describe("plugin hook script", () => {
	const stub = (root: string) => {
		write(root, "node_modules/.bin/codeatlas-ui", `#!/bin/sh\necho "$@" > "${root}/args.txt"\n`);
		chmodSync(join(root, "node_modules/.bin/codeatlas-ui"), 0o755);
	};

	it("runs the project's own binary, in the project, with --dir and the hook's arguments", () => {
		const root = agentProject();
		stub(root);
		const r = Bun.spawnSync(
			["sh", join(PLUGIN, "hooks/check.sh"), "--changed", "--emit", "claude"],
			{
				env: { ...process.env, CLAUDE_PROJECT_DIR: root },
			}
		);
		expect(r.exitCode).toBe(0);
		expect(read(root, "args.txt").trim()).toBe(`check --dir ${root} --changed --emit claude`);
	}, 15000);

	it("falls back to the pinned package through npx when the project has no binary", () => {
		const script = readFileSync(join(PLUGIN, "hooks/check.sh"), "utf8");
		const fallback = script.split("\n").find((l) => l.startsWith("exec npx"));
		expect(fallback).toBe(
			`exec npx -y -p @codeatlasdev/ui@${version} codeatlas-ui check --dir "$dir" "$@"`
		);
	});
});
