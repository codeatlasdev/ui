import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { command } from "../../../../plugins/codeatlas-ui/hooks/check.ts";
import { versionSteps } from "../../../../scripts/release/release-meta.ts";
import { syncPlugin } from "../../scripts/sync-plugin.ts";
import { filesUnder } from "../../src/cli/agents/skills.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";
import { agentProject, read, write } from "./agents-helpers";

afterAll(cleanTmp);

const ROOT = resolve(import.meta.dir, "../../../..");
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

	it("starts the MCP server from the pinned version, naming the package", () => {
		const mcp = json(join(PLUGIN, ".mcp.json")).mcpServers["codeatlas-ui"];
		expect(mcp).toEqual({
			command: "npx",
			args: ["-y", "-p", `@codeatlasdev/ui@${version}`, "ca-ui-mcp"],
		});
	});

	it("the sync rewrites a stale plugin and marketplace to a new version and is a no-op the second time", () => {
		const copy = tmpDir("ca-plugin-");
		cpSync(PLUGIN, join(copy, "plugins/codeatlas-ui"), { recursive: true, dereference: true });
		cpSync(join(ROOT, ".claude-plugin"), join(copy, ".claude-plugin"), { recursive: true });
		expect(syncPlugin("77.0.0", copy).sort()).toEqual([
			".claude-plugin/marketplace.json",
			"plugins/codeatlas-ui/.claude-plugin/plugin.json",
			"plugins/codeatlas-ui/.mcp.json",
			"plugins/codeatlas-ui/hooks/check.ts",
		]);
		const plugin = join(copy, "plugins/codeatlas-ui");
		expect(json(join(plugin, ".claude-plugin/plugin.json")).version).toBe("77.0.0");
		expect(json(join(plugin, ".mcp.json")).mcpServers["codeatlas-ui"].args[2]).toBe(
			"@codeatlasdev/ui@77.0.0"
		);
		expect(readFileSync(join(plugin, "hooks/check.ts"), "utf8")).toContain(
			'"@codeatlasdev/ui@77.0.0"'
		);
		expect(json(join(copy, ".claude-plugin/marketplace.json")).plugins[0].source.ref).toBe(
			"@codeatlasdev/ui@77.0.0"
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
	it("is listed by the marketplace at the repository root, installed from the release tag of the package version", () => {
		const market = json(join(ROOT, ".claude-plugin/marketplace.json"));
		expect(market.name).toBe("codeatlas");
		expect(market.owner.name).toBeTruthy();
		const entry = market.plugins.find((p: { name: string }) => p.name === "codeatlas-ui");
		// #1615: a relative source installs main, which is ahead of the package every command here is pinned to (4.6.0
		// had no `check`). The tag holds the plugin exactly as it was published with that version.
		expect(entry.source).toEqual({
			source: "git-subdir",
			url: "https://github.com/codeatlasdev/ui.git",
			path: "plugins/codeatlas-ui",
			ref: `@codeatlasdev/ui@${version}`,
		});
		expect(json(join(ROOT, entry.source.path, ".claude-plugin/plugin.json")).name).toBe(
			"codeatlas-ui"
		);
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

	it("hooks: session start, after an edit and before the stop, each runs check.ts with its --emit", () => {
		const { hooks } = json(join(PLUGIN, "hooks/hooks.json"));
		const command = (event: string) =>
			hooks[event].flatMap((g: { hooks: { command: string }[] }) => g.hooks.map((h) => h.command));
		const run = 'bun "${CLAUDE_PLUGIN_ROOT}/hooks/check.ts"';
		expect(command("SessionStart")[0]).toStartWith(`${run} --emit claude-start || `);
		expect(command("PostToolUse")).toEqual([`${run} --changed --emit claude`]);
		expect(command("Stop")).toEqual([`${run} --changed --emit claude-stop`]);
		expect(hooks.PostToolUse[0].matcher).toBe("Edit|Write|MultiEdit");
		expect(hooks.SessionStart[0].matcher).toBe("startup");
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
	/** A project with `@codeatlasdev/ui` installed, whose CLI records what it was started with. */
	const install = (root: string, installed: string) => {
		write(
			root,
			"node_modules/@codeatlasdev/ui/cli.js",
			`require("node:fs").writeFileSync(${JSON.stringify(join(root, "args.txt"))}, process.argv.slice(2).join(" "))`
		);
		write(
			root,
			"node_modules/@codeatlasdev/ui/package.json",
			JSON.stringify({ version: installed, bin: { "codeatlas-ui": "cli.js" } })
		);
	};
	const HOOK = join(PLUGIN, "hooks/check.ts");
	const args = ["--changed", "--emit", "claude"];

	it("runs the project's own CLI, in the project, with --dir and the hook's arguments", () => {
		const root = agentProject();
		install(root, "5.0.0");
		const p = Bun.spawnSync([process.execPath, HOOK, ...args], {
			env: { ...process.env, CLAUDE_PROJECT_DIR: root },
		});
		expect(p.exitCode).toBe(0);
		expect(read(root, "args.txt")).toBe(`check --dir ${root} --changed --emit claude`);
	}, 15000);

	// An install older than 5.0 has no `check`: it would print its help into the agent's context (#1615).
	it("falls back to the pinned package, named, for an old install and for none", () => {
		const old = agentProject();
		install(old, "4.6.0");
		for (const root of [old, agentProject()])
			expect(command(root, args, "/bin/node", "bun")).toEqual([
				"bun",
				"x",
				"-p",
				`@codeatlasdev/ui@${version}`,
				"codeatlas-ui",
				"check",
				"--dir",
				root,
				...args,
			]);
	});

	it.skipIf(process.platform === "win32")("tells the user when Bun is missing", () => {
		const { hooks } = json(join(PLUGIN, "hooks/hooks.json"));
		const p = Bun.spawnSync(["/bin/sh", "-c", hooks.SessionStart[0].hooks[0].command], {
			env: { PATH: "/nowhere", CLAUDE_PLUGIN_ROOT: PLUGIN },
		});
		expect(p.exitCode).toBe(0);
		expect(JSON.parse(p.stdout.toString()).systemMessage).toContain("Bun");
	});
});
