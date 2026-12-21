import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, lstatSync, mkdirSync, readlinkSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { initAgents } from "../../src/cli/agents/index.ts";
import { AGENT_IDS, type AgentId } from "../../src/cli/agents/plan.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";
import {
	agentProject,
	fakeSkills,
	installPackageSkills,
	read,
	snapshot,
	write,
} from "./agents-helpers";

afterAll(cleanTmp);

const skillsDir = fakeSkills();
const VERSION = "9.9.9";
const run = (root: string, agents: string[], extra = {}) => {
	const lines: string[] = [];
	const ok = initAgents(root, {
		agents,
		write: true,
		version: VERSION,
		skillsDir,
		env: { home: "", path: "" },
		log: (l) => lines.push(l),
		...extra,
	});
	return { ok, lines: lines.join("\n") };
};

const SKILLS = (dir: string) => [
	`${dir}/ca-audit/.codeatlas-ui.json`,
	`${dir}/ca-audit/SKILL.md`,
	`${dir}/ca-build-screen/.codeatlas-ui.json`,
	`${dir}/ca-build-screen/SKILL.md`,
	`${dir}/codeatlas-ui/.codeatlas-ui.json`,
	`${dir}/codeatlas-ui/SKILL.md`,
	`${dir}/codeatlas-ui/playbooks/critique.md`,
	`${dir}/codeatlas-writing/.codeatlas-ui.json`,
	`${dir}/codeatlas-writing/SKILL.md`,
];
const COMMON = ["AGENTS.md", ".gitignore", "package.json"];

/** The files `init --agents <agent>` writes in an empty project, from AgentFormats.md. */
const EXPECTED: Record<AgentId, string[]> = {
	claude: [".mcp.json", ".claude/settings.json", ...SKILLS(".claude/skills")],
	codex: [".codex/config.toml", ".codex/hooks.json", ...SKILLS(".agents/skills")],
	omp: [".mcp.json", ".omp/hooks/post/codeatlas-ui.ts", ...SKILLS(".agents/skills")],
	cursor: [".cursor/mcp.json", ".cursor/hooks.json", ...SKILLS(".agents/skills")],
	gemini: [".gemini/settings.json", ...SKILLS(".agents/skills")],
	copilot: [".github/mcp.json", ".github/hooks/codeatlas-ui.json", ...SKILLS(".agents/skills")],
	opencode: ["opencode.json", ...SKILLS(".agents/skills")],
};

describe("init --agents: the files each agent gets", () => {
	for (const agent of AGENT_IDS) {
		it(`${agent}: exactly its files, and a second run changes nothing`, () => {
			const root = agentProject();
			const first = run(root, [agent]);
			expect(first.ok).toBe(true);
			const files = snapshot(root);
			// opencode has no hook that writes the baseline, so it needs no .gitignore entry
			const common = agent === "opencode" ? COMMON.filter((f) => f !== ".gitignore") : COMMON;
			expect(Object.keys(files).sort()).toEqual([...common, ...EXPECTED[agent]].sort());

			const second = run(root, [agent]);
			expect(snapshot(root)).toEqual(files);
			expect(second.lines).not.toMatch(/\b(create|patch|update|would)\b/);
			expect(second.lines).toContain("already set up");
		});
	}

	it("writes all seven side by side: one shared skills directory, one .mcp.json", () => {
		const root = agentProject();
		expect(run(root, [...AGENT_IDS]).ok).toBe(true);
		const files = Object.keys(snapshot(root));
		const unique = new Set(files);
		expect(unique.size).toBe(files.length);
		for (const f of [
			".claude/skills/codeatlas-ui/SKILL.md",
			".agents/skills/codeatlas-ui/SKILL.md",
		])
			expect(files).toContain(f);
		const mcp = JSON.parse(read(root, ".mcp.json"));
		expect(Object.keys(mcp.mcpServers)).toEqual(["codeatlas-ui"]);
		const again = snapshot(root);
		run(root, [...AGENT_IDS]);
		expect(snapshot(root)).toEqual(again);
	});

	it("is a dry run without write, and says what it would do", () => {
		const root = agentProject();
		const { lines } = run(root, ["claude"], { write: false });
		expect(existsSync(join(root, ".mcp.json"))).toBe(false);
		expect(lines).toContain("would create  .mcp.json");
		expect(lines).toContain("Re-run with --write");
	});

	it("rejects an unknown agent and an empty list, and writes nothing", () => {
		const root = agentProject();
		const before = snapshot(root);
		expect(run(root, ["vim"]).ok).toBe(false);
		expect(run(root, ["claude", "vim"]).lines).toContain('unknown agent "vim"');
		expect(run(root, []).ok).toBe(false);
		expect(snapshot(root)).toEqual(before);
	});
});

describe("init --agents: what it writes", () => {
	it("pins the MCP server to the package version, always naming the package", () => {
		const root = agentProject();
		run(root, ["claude", "codex", "cursor", "gemini", "copilot", "opencode"]);
		const entry = (path: string) => JSON.parse(read(root, path)).mcpServers["codeatlas-ui"];
		for (const path of [
			".mcp.json",
			".cursor/mcp.json",
			".gemini/settings.json",
			".github/mcp.json",
		])
			expect(entry(path)).toMatchObject({
				command: "npx",
				args: ["-y", "-p", `@codeatlasdev/ui@${VERSION}`, "ca-ui-mcp"],
			});
		expect(entry(".github/mcp.json").tools).toEqual(["*"]);
		expect(JSON.parse(read(root, "opencode.json")).mcp.servers["codeatlas-ui"]).toEqual({
			type: "local",
			command: ["npx", "-y", "-p", `@codeatlasdev/ui@${VERSION}`, "ca-ui-mcp"],
		});
		expect(read(root, ".codex/config.toml")).toContain(
			`args = ["-y", "-p", "@codeatlasdev/ui@${VERSION}", "ca-ui-mcp"]`
		);
	});

	it("calls the project's own binary when the app depends on the package, npx pinned when not", () => {
		const local = agentProject();
		run(local, ["claude"]);
		const cmds = (root: string) =>
			JSON.stringify(JSON.parse(read(root, ".claude/settings.json")).hooks);
		expect(cmds(local)).toContain('\\"$CLAUDE_PROJECT_DIR\\"/node_modules/.bin/codeatlas-ui check');
		expect(cmds(local)).not.toContain("npx");
		const remote = agentProject({}, false);
		const { lines } = run(remote, ["claude"]);
		expect(cmds(remote)).toContain(`npx -y -p @codeatlasdev/ui@${VERSION} codeatlas-ui check`);
		expect(lines).toContain("is not a dependency of this project");
	});

	it("wires the session start, the edit and the stop of each hook agent to --emit", () => {
		const root = agentProject();
		run(root, ["claude", "codex", "cursor", "gemini", "copilot"]);
		const emits = (path: string) =>
			[...JSON.stringify(JSON.parse(read(root, path)).hooks).matchAll(/--emit ([a-z-]+)/g)].map(
				(m) => m[1]
			);
		for (const [agent, path] of [
			["claude", ".claude/settings.json"],
			["codex", ".codex/hooks.json"],
			["cursor", ".cursor/hooks.json"],
			["gemini", ".gemini/settings.json"],
			["copilot", ".github/hooks/codeatlas-ui.json"],
		])
			expect(emits(path).sort()).toEqual([agent, `${agent}-start`, `${agent}-stop`].sort());
	});

	it("caps Cursor's stop hook with its own loop_limit", () => {
		const root = agentProject();
		run(root, ["cursor"]);
		const hooks = JSON.parse(read(root, ".cursor/hooks.json"));
		expect(hooks.version).toBe(1);
		expect(hooks.hooks.stop[0].loop_limit).toBe(3);
	});

	it("makes Gemini CLI read AGENTS.md and ignores the baseline in git", () => {
		const root = agentProject({ ".gitignore": "node_modules\n" });
		run(root, ["gemini"]);
		expect(JSON.parse(read(root, ".gemini/settings.json")).context.fileName).toEqual([
			"GEMINI.md",
			"AGENTS.md",
		]);
		expect(read(root, ".gitignore")).toMatch(
			/^node_modules\n\n# codeatlas-ui:start\n\.codeatlas\/\n# codeatlas-ui:end\n$/
		);
	});

	it("puts the routing and the definition of done in AGENTS.md", () => {
		const root = agentProject();
		run(root, ["codex"]);
		const md = read(root, "AGENTS.md");
		expect(md).toContain("`codeatlas-ui` skill");
		expect(md).toContain("`check_svelte`");
		expect(md).toContain("`audit_screen`");
		expect(md).toContain("At most 3 rounds");
	});

	it("copies the real skills of the repository, the router with its playbooks and references", () => {
		const root = agentProject();
		const lines: string[] = [];
		initAgents(root, {
			agents: ["codex"],
			write: true,
			env: { home: "", path: "" },
			log: (l) => lines.push(l),
		});
		for (const f of [
			".agents/skills/codeatlas-ui/SKILL.md",
			".agents/skills/codeatlas-ui/playbooks/critique.md",
			".agents/skills/ca-build-screen/SKILL.md",
			".agents/skills/ca-audit/SKILL.md",
		])
			expect(existsSync(join(root, f)), f).toBe(true);
		expect(existsSync(join(root, ".agents/skills/codeatlas-dx/SKILL.md"))).toBe(true);
		expect(existsSync(join(root, ".agents/skills/codeatlas-writing/SKILL.md"))).toBe(true);
	}, 15000);
});

describe("init --agents: skills linked to the installed package", () => {
	const NAMES = ["ca-audit", "ca-build-screen", "codeatlas-ui", "codeatlas-writing"];

	it("links every skill, ignores the links in git, and follows a package update", () => {
		const root = agentProject();
		const installed = installPackageSkills(root, skillsDir);
		const { lines } = run(root, ["claude", "codex"]);
		for (const dir of [".claude/skills", ".agents/skills"])
			for (const name of NAMES) {
				const path = join(root, dir, name);
				expect(lstatSync(path).isSymbolicLink(), `${dir}/${name}`).toBe(true);
				expect(realpathSync(path)).toBe(realpathSync(join(installed, name)));
				expect(lines).toContain(`link    ${dir}/${name}`);
			}
		expect(readlinkSync(join(root, ".claude/skills/ca-audit"))).toBe(
			"../../node_modules/@codeatlasdev/ui/skills/ca-audit"
		);
		const ignore = read(root, ".gitignore");
		for (const name of NAMES) expect(ignore).toContain(`/.claude/skills/${name}\n`);
		write(root, "node_modules/@codeatlasdev/ui/skills/ca-audit/SKILL.md", "# audit 2\n");
		expect(read(root, ".agents/skills/ca-audit/SKILL.md")).toBe("# audit 2\n");
		const again = run(root, ["claude", "codex"]);
		expect(again.lines).toContain("ok      .agents/skills/ca-audit (already set up)");
		expect(again.lines).not.toContain("link    ");
	});

	it("links the package a workspace root hoisted, from an app below it", () => {
		const workspace = tmpDir("ca-workspace-");
		const installed = installPackageSkills(workspace, skillsDir);
		const app = join(workspace, "apps/web");
		mkdirSync(app, { recursive: true });
		cpSync(join(agentProject(), "package.json"), join(app, "package.json"));
		run(app, ["codex"]);
		expect(realpathSync(join(app, ".agents/skills/codeatlas-ui"))).toBe(
			realpathSync(join(installed, "codeatlas-ui"))
		);
	});

	it("replaces a copy it wrote before with a link, and keeps a skill of the user's", () => {
		const root = agentProject({ ".agents/skills/ca-audit/SKILL.md": "my audit\n" });
		run(root, ["codex"]);
		installPackageSkills(root, skillsDir);
		const { lines } = run(root, ["codex"]);
		expect(lines).toContain("link    .agents/skills/codeatlas-ui");
		expect(lstatSync(join(root, ".agents/skills/codeatlas-ui")).isSymbolicLink()).toBe(true);
		expect(read(root, ".agents/skills/ca-audit/SKILL.md")).toBe("my audit\n");
		expect(read(root, ".gitignore")).not.toContain("/.agents/skills/ca-audit");
	});
});

describe("init --agents: user content survives", () => {
	const USER_HOOK = { type: "command", command: "echo mine" };

	it("merges into JSON the user already has: other servers, settings and their own hooks", () => {
		const root = agentProject({
			".mcp.json": JSON.stringify({ mcpServers: { acme: { command: "acme" } }, other: 1 }),
			".claude/settings.json": JSON.stringify({
				permissions: { allow: ["Bash(ls)"] },
				hooks: {
					PostToolUse: [{ matcher: "Bash", hooks: [USER_HOOK] }],
					Notification: [{ hooks: [USER_HOOK] }],
				},
			}),
		});
		run(root, ["claude"]);
		const mcp = JSON.parse(read(root, ".mcp.json"));
		expect(mcp.mcpServers.acme).toEqual({ command: "acme" });
		expect(mcp.other).toBe(1);
		expect(mcp.mcpServers["codeatlas-ui"].command).toBe("npx");
		const settings = JSON.parse(read(root, ".claude/settings.json"));
		expect(settings.permissions).toEqual({ allow: ["Bash(ls)"] });
		expect(settings.hooks.Notification).toEqual([{ hooks: [USER_HOOK] }]);
		const post = settings.hooks.PostToolUse;
		expect(post).toHaveLength(2);
		expect(post[0]).toEqual({ matcher: "Bash", hooks: [USER_HOOK] });
		expect(post[1].hooks[0].command).toContain("codeatlas-ui check");
	});

	it("keeps a hook of the user's that sits in the same group as ours, and never duplicates ours", () => {
		const ours = `"$CLAUDE_PROJECT_DIR"/node_modules/.bin/codeatlas-ui check --dir x --changed --emit claude`;
		const root = agentProject({
			".claude/settings.json": JSON.stringify({
				hooks: {
					PostToolUse: [
						{ matcher: "Edit", hooks: [{ type: "command", command: ours }, USER_HOOK] },
					],
				},
			}),
		});
		run(root, ["claude"]);
		run(root, ["claude"]);
		const post = JSON.parse(read(root, ".claude/settings.json")).hooks.PostToolUse;
		const commands = post.flatMap((g: { hooks: { command: string }[] }) =>
			g.hooks.map((h) => h.command)
		);
		expect(commands.filter((c: string) => c.includes("codeatlas-ui check"))).toHaveLength(1);
		expect(commands).toContain("echo mine");
	});

	it("merges Cursor, Copilot and Gemini hook lists the same way", () => {
		const mine = { command: "echo mine" };
		const root = agentProject({
			".cursor/hooks.json": JSON.stringify({ version: 1, hooks: { stop: [mine] } }),
			".github/hooks/codeatlas-ui.json": JSON.stringify({
				version: 1,
				hooks: { agentStop: [mine] },
			}),
			".gemini/settings.json": JSON.stringify({
				theme: "dark",
				context: { fileName: "GEMINI.md" },
				mcpServers: { acme: { command: "acme" } },
				hooks: { AfterAgent: [{ hooks: [{ type: "command", command: "echo mine" }] }] },
			}),
		});
		run(root, ["cursor", "copilot", "gemini"]);
		expect(JSON.parse(read(root, ".cursor/hooks.json")).hooks.stop[0]).toEqual(mine);
		expect(JSON.parse(read(root, ".cursor/hooks.json")).hooks.stop).toHaveLength(2);
		expect(JSON.parse(read(root, ".github/hooks/codeatlas-ui.json")).hooks.agentStop[0]).toEqual(
			mine
		);
		const gemini = JSON.parse(read(root, ".gemini/settings.json"));
		expect(gemini.theme).toBe("dark");
		expect(gemini.mcpServers.acme).toEqual({ command: "acme" });
		expect(gemini.context.fileName).toEqual(["GEMINI.md", "AGENTS.md"]);
		expect(gemini.hooks.AfterAgent).toHaveLength(2);
		expect(gemini.hooks.AfterAgent[0].hooks[0].command).toBe("echo mine");
	});

	it("fences its block in markdown, gitignore and TOML, and leaves the rest as it was", () => {
		const root = agentProject({
			"AGENTS.md": "# Acme\n\nUse pnpm.\n",
			".gitignore": "dist\n.env\n",
			".codex/config.toml": 'model = "gpt-5"\n\n[mcp_servers.acme]\ncommand = "acme"\n',
		});
		run(root, ["codex"]);
		expect(read(root, "AGENTS.md").startsWith("# Acme\n\nUse pnpm.\n\n")).toBe(true);
		expect(read(root, ".gitignore").startsWith("dist\n.env\n\n")).toBe(true);
		const toml = read(root, ".codex/config.toml");
		expect(toml.startsWith('model = "gpt-5"\n\n[mcp_servers.acme]\ncommand = "acme"\n')).toBe(true);
		expect(toml).toContain("[mcp_servers.codeatlas-ui]");
		const again = snapshot(root);
		run(root, ["codex"]);
		expect(snapshot(root)).toEqual(again);
	});

	it("never replaces a server, a skill or a hook module of the user's under our name", () => {
		const mine = "// my own hook\n";
		const root = agentProject({
			".mcp.json": JSON.stringify({ mcpServers: { "codeatlas-ui": { command: "my-server" } } }),
			".codex/config.toml": '[mcp_servers.codeatlas-ui]\ncommand = "mine"\n',
			".agents/skills/ca-audit/SKILL.md": "my audit\n",
			".omp/hooks/post/codeatlas-ui.ts": mine,
		});
		const { lines } = run(root, ["claude", "codex", "omp"]);
		expect(JSON.parse(read(root, ".mcp.json")).mcpServers["codeatlas-ui"]).toEqual({
			command: "my-server",
		});
		expect(read(root, ".codex/config.toml")).toBe('[mcp_servers.codeatlas-ui]\ncommand = "mine"\n');
		expect(read(root, ".agents/skills/ca-audit/SKILL.md")).toBe("my audit\n");
		expect(read(root, ".omp/hooks/post/codeatlas-ui.ts")).toBe(mine);
		expect(lines).toContain("`codeatlas-ui` is already defined and is not ours");
		expect(lines).toContain("a command of yours with this name");
	});

	it("does not rewrite a JSON file it cannot parse (comments), and reports it", () => {
		const jsonc = '{\n  // my servers\n  "mcpServers": {}\n}\n';
		const root = agentProject({ ".mcp.json": jsonc });
		const { ok, lines } = run(root, ["claude"]);
		expect(ok).toBe(false);
		expect(read(root, ".mcp.json")).toBe(jsonc);
		expect(lines).toContain("manual  .mcp.json");
	});

	it("keeps the indentation of a JSON file", () => {
		const root = agentProject({ ".mcp.json": '{\n\t"mcpServers": {}\n}\n' });
		run(root, ["claude"]);
		expect(read(root, ".mcp.json")).toMatch(/^\{\n\t"mcpServers": \{\n\t\t"codeatlas-ui"/);
	});

	it("edits opencode.jsonc when that is the file the project has", () => {
		const root = agentProject({ "opencode.jsonc": "{}\n" });
		run(root, ["opencode"]);
		expect(existsSync(join(root, "opencode.json"))).toBe(false);
		expect(JSON.parse(read(root, "opencode.jsonc")).mcp.servers["codeatlas-ui"].type).toBe("local");
	});

	it("updates what is ours on a new version without duplicating it, and rewrites the stale skill", () => {
		const root = agentProject();
		run(root, ["claude", "omp"], { version: "1.0.0" });
		write(root, ".claude/skills/codeatlas-ui/extra.md", "added by hand\n");
		const { lines } = run(root, ["claude", "omp"], { version: "2.0.0" });
		expect(lines).toContain("update  .claude/skills/codeatlas-ui/");
		const mcp = JSON.parse(read(root, ".mcp.json")).mcpServers["codeatlas-ui"];
		expect(mcp.args).toContain("@codeatlasdev/ui@2.0.0");
		expect(read(root, ".omp/hooks/post/codeatlas-ui.ts")).toContain("codeatlas-ui:managed v2.0.0");
		expect(existsSync(join(root, ".claude/skills/codeatlas-ui/extra.md"))).toBe(false);
		expect(read(root, ".claude/skills/codeatlas-ui/.codeatlas-ui.json")).toContain('"2.0.0"');
	});
});

describe("init --agents auto", () => {
	it("picks the agents the project or the machine has, and says why", () => {
		const root = agentProject({ ".cursor/mcp.json": "{}", "GEMINI.md": "x" });
		const { ok, lines } = run(root, ["auto"], { env: { home: "", path: "" } });
		expect(ok).toBe(true);
		expect(lines).toContain("Agents: cursor (.cursor), gemini (GEMINI.md).");
		expect(existsSync(join(root, ".cursor/hooks.json"))).toBe(true);
		expect(existsSync(join(root, ".claude"))).toBe(false);
	});

	it("finds a binary on PATH and a config directory in the home directory", () => {
		const root = agentProject();
		const bin = agentProject({ codex: "#!/bin/sh\n" });
		require("node:fs").chmodSync(join(bin, "codex"), 0o755);
		const home = agentProject({ ".omp/agent.yml": "x" });
		const { lines } = run(root, ["auto"], { env: { home, path: bin } });
		expect(lines).toContain(`codex (codex on PATH)`);
		expect(lines).toContain("omp (~/.omp)");
	});

	it("stops with a way out when it finds none, and writes nothing", () => {
		const root = agentProject();
		const before = snapshot(root);
		const { ok, lines } = run(root, ["auto"]);
		expect(ok).toBe(false);
		expect(lines).toContain("--agents claude,codex,omp,cursor,gemini,copilot,opencode");
		expect(snapshot(root)).toEqual(before);
	});
});
