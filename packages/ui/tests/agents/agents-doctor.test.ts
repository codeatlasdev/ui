import { afterAll, describe, expect, it } from "bun:test";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { runAgentsDoctor } from "../../src/cli/agents/doctor.ts";
import { initAgents } from "../../src/cli/agents/index.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";
import { agentProject, fakeSkills, installPackageSkills, read, write } from "./agents-helpers";

afterAll(cleanTmp);

const skillsDir = fakeSkills();
const init = (root: string, agents: string[], version: string) =>
	initAgents(root, { agents, write: true, version, skillsDir, log: () => {} });
const doctor = (root: string, version: string, codexHome = tmpDir("ca-codex-home-")) => {
	const lines: string[] = [];
	const { reports } = runAgentsDoctor(root, {
		version,
		skillsDir,
		codexHome,
		log: (l) => lines.push(l),
	});
	return { reports, text: lines.join("\n") };
};

describe("doctor --agents", () => {
	it("says nothing is installed and how to install, in a project with no integration", () => {
		const { reports, text } = doctor(agentProject(), "1.0.0");
		expect(reports.filter((r) => r.installed)).toEqual([]);
		expect(text).toContain("no agent integration installed");
		expect(text).toContain("codeatlas-ui init --agents auto --write");
	});

	it("lists only the agents that are installed, each with its version, when everything is current", () => {
		const root = agentProject();
		init(root, ["claude", "codex"], "1.0.0");
		const { reports, text } = doctor(root, "1.0.0");
		expect(reports.filter((r) => r.installed).map((r) => r.agent)).toEqual(["claude", "codex"]);
		expect(text).toMatch(/^claude\s+ok\s+1\.0\.0$/m);
		expect(text).toMatch(/^codex\s+ok\s+1\.0\.0$/m);
		expect(text).not.toContain("cursor");
		expect(text).toContain("everything installed is up to date");
	});

	it("reports what is stale after a package upgrade, with the version it has and the one it should have", () => {
		const root = agentProject({}, false);
		init(root, ["claude", "omp"], "1.0.0");
		const { text } = doctor(root, "2.0.0");
		expect(text).toMatch(/^claude\s+stale 1\.0\.0, package is 2\.0\.0$/m);
		for (const file of [
			".mcp.json",
			".claude/settings.json",
			".claude/skills/codeatlas-ui",
			".omp/hooks/post/codeatlas-ui.ts",
		])
			expect(text, file).toMatch(new RegExp(`stale\\s+${file.replace(/[./]/g, "\\$&")}`));
		expect(text).toContain("codeatlas-ui init --agents claude,omp --write");
		// init fixes it, and the doctor agrees
		init(root, ["claude", "omp"], "2.0.0");
		expect(doctor(root, "2.0.0").text).toContain("everything installed is up to date");
	});

	it("calls linked skills and the .gitignore two agents share current", () => {
		const root = agentProject();
		installPackageSkills(root, skillsDir);
		init(root, ["claude", "codex"], "1.0.0");
		const { reports, text } = doctor(root, "1.0.0");
		for (const r of reports.filter((r) => r.installed)) expect(r.stale, r.agent).toEqual([]);
		expect(text).toContain("everything installed is up to date");
		const claude = reports.find((r) => r.agent === "claude");
		expect(claude?.ok.map((e) => e.op.path)).toContain(".claude/skills/codeatlas-ui");
		// a new package version changes the pinned commands, never a linked skill
		const later = doctor(root, "2.0.0").reports.flatMap((r) => r.stale);
		expect(later.filter((e) => e.op.kind === "skill")).toEqual([]);
	});

	it("reports a hook or an MCP entry that was removed as missing, while the rest is still installed", () => {
		const hooks = agentProject();
		init(hooks, ["cursor"], "1.0.0");
		write(hooks, ".cursor/hooks.json", '{"version":1,"hooks":{}}\n');
		expect(doctor(hooks, "1.0.0").text).toMatch(
			/^cursor\s+stale[\s\S]*missing\s+\.cursor\/hooks\.json \(hooks\)/m
		);
		const mcp = agentProject();
		init(mcp, ["cursor"], "1.0.0");
		write(mcp, ".cursor/mcp.json", "{}\n");
		expect(doctor(mcp, "1.0.0").text).toMatch(/missing\s+\.cursor\/mcp\.json \(MCP server\)/);
	});

	it("notes a file of the user's that init leaves alone, and does not call it stale", () => {
		const root = agentProject({ ".agents/skills/ca-audit/SKILL.md": "mine\n" });
		init(root, ["codex"], "1.0.0");
		const { text } = doctor(root, "1.0.0");
		expect(text).toMatch(/foreign\s+\.agents\/skills\/ca-audit: a skill of yours/);
		expect(text).not.toMatch(/stale\s+\.agents\/skills\/ca-audit/);
		expect(read(root, ".agents/skills/ca-audit/SKILL.md")).toBe("mine\n");
	});

	it("does not call an agent installed because another one shares its files", () => {
		const root = agentProject();
		init(root, ["omp"], "1.0.0");
		const installed = doctor(root, "1.0.0")
			.reports.filter((r) => r.installed)
			.map((r) => r.agent);
		expect(installed).toEqual(["omp"]);
	});
});

// #1626: Codex skips project hooks until they are trusted in /hooks, and the project's own files until the project is
// trusted; both are in `$CODEX_HOME/config.toml`.
describe("doctor --agents: codex trust", () => {
	const HASH = "sha256:0123456789abcdef0123456789abcdef";
	const config = (toml: string) => {
		const home = tmpDir("ca-codex-home-");
		write(home, "config.toml", toml);
		return home;
	};
	const codexProject = () => {
		const root = agentProject();
		init(root, ["codex"], "1.0.0");
		return root;
	};
	const hooksFile = (root: string) => join(realpathSync(root), ".codex/hooks.json");
	const state = (root: string, keys: string[]) =>
		keys
			.map((k) => `[hooks.state."${hooksFile(root)}:${k}"]\ntrusted_hash = "${HASH}"\n`)
			.join("\n");

	it("warns that the project and each hook are not trusted, with the fix, when there is no config at all", () => {
		const root = codexProject();
		const { reports, text } = doctor(root, "1.0.0");
		const trust = reports.find((r) => r.agent === "codex")?.trust;
		expect(trust?.projectTrusted).toBe(false);
		expect(trust?.hooks.map((h) => [h.event, h.trusted])).toEqual([
			["SessionStart", false],
			["PostToolUse", false],
			["Stop", false],
		]);
		expect(text).toContain("warn    project: not trusted");
		expect(text).toContain("do not load");
		for (const event of ["SessionStart", "PostToolUse", "Stop"])
			expect(text).toContain(`warn    hook ${event}: not trusted`);
		expect(text).toContain(
			"fix: open codex in this project, run /hooks and trust the codeatlas-ui hooks"
		);
		// #1628: `codex exec --trust` also lets the project's MCP commands run outside the sandbox (codex exec --help,
		// 0.172.0); the interactive step comes first and the flag is never suggested without that side effect.
		expect(text).toContain("fix: open codex in this project and trust it");
		expect(text).toContain(
			"`codex exec --trust` does the same and also lets this project's MCP commands run outside the sandbox"
		);
		expect(text).toContain("Codex still skips 4 things until you trust them");
	});

	it("says trusted, without checking the hash, for the project and for each hook that has an entry", () => {
		const root = codexProject();
		const home = config(
			`[projects."${realpathSync(root)}"]\ntrust_level = "trusted"\n\n${state(root, [
				"session_start:0:0",
				"post_tool_use:0:0",
				"stop:0:0",
			])}`
		);
		const { text } = doctor(root, "1.0.0", home);
		expect(text).toContain("trust   project: trusted");
		for (const event of ["SessionStart", "PostToolUse", "Stop"])
			expect(text).toContain(
				`trust   hook ${event}: trusted (the stored hash is not checked: re-trust after init --agents rewrites the hooks)`
			);
		expect(text).not.toContain("warn");
		expect(text).not.toContain("Codex still skips");
		expect(text).not.toContain(HASH);
		expect(text).not.toContain("0123456789abcdef");
	});

	it("warns only for the hook with no entry", () => {
		const root = codexProject();
		const home = config(
			`[projects."${realpathSync(root)}"]\ntrust_level = "trusted"\n\n${state(root, [
				"session_start:0:0",
				"stop:0:0",
			])}`
		);
		const { text } = doctor(root, "1.0.0", home);
		expect(text).toContain("trust   hook SessionStart");
		expect(text).toContain("warn    hook PostToolUse: not trusted");
		expect(text).toContain("trust   hook Stop");
	});

	it("keys a hook by its group and handler index in hooks.json, snake_case event", () => {
		const root = codexProject();
		// A group of the user's before ours moves ours to index 1: an entry at 0:0 is the user's hook, not ours.
		const file = JSON.parse(read(root, ".codex/hooks.json"));
		file.hooks.PostToolUse.unshift({
			hooks: [{ type: "command", command: "echo mine" }],
		});
		write(root, ".codex/hooks.json", JSON.stringify(file));
		const home = config(`${state(root, ["post_tool_use:0:0"])}`);
		const before = doctor(root, "1.0.0", home).reports.find((r) => r.agent === "codex")?.trust;
		expect(before?.hooks.find((h) => h.event === "PostToolUse")).toMatchObject({
			key: `${hooksFile(root)}:post_tool_use:1:0`,
			trusted: false,
		});
		const trusted = config(`${state(root, ["post_tool_use:1:0"])}`);
		const after = doctor(root, "1.0.0", trusted).reports.find((r) => r.agent === "codex")?.trust;
		expect(after?.hooks.find((h) => h.event === "PostToolUse")?.trusted).toBe(true);
	});

	it("an entry without a hash is not trust", () => {
		const root = codexProject();
		const home = config(`[hooks.state."${hooksFile(root)}:stop:0:0"]\nenabled = true\n`);
		const trust = doctor(root, "1.0.0", home).reports.find((r) => r.agent === "codex")?.trust;
		expect(trust?.hooks.find((h) => h.event === "Stop")?.trusted).toBe(false);
	});

	it("a project marked untrusted says so", () => {
		const root = codexProject();
		const home = config(`[projects."${realpathSync(root)}"]\ntrust_level = "untrusted"\n`);
		const { text } = doctor(root, "1.0.0", home);
		expect(text).toContain("marked untrusted");
		expect(text).toContain('trust_level = "trusted"');
	});

	it("reads the repository above the project: trust given to the repo root covers a subdirectory", () => {
		const repo = agentProject({ ".git/HEAD": "ref: refs/heads/main\n" });
		const sub = join(repo, "apps/web");
		write(repo, "apps/web/package.json", "{}");
		init(sub, ["codex"], "1.0.0");
		const home = config(`[projects."${realpathSync(repo)}"]\ntrust_level = "trusted"\n`);
		expect(doctor(sub, "1.0.0", home).text).toContain("trust   project: trusted");
	});

	it("a config that is not TOML is reported as unreadable, not as untrusted", () => {
		const root = codexProject();
		const { text } = doctor(root, "1.0.0", config("[projects\nbroken"));
		expect(text).toContain("not TOML");
		expect(text).not.toContain("warn    project");
	});

	it("says nothing of trust for an agent other than codex", () => {
		const root = agentProject();
		init(root, ["claude"], "1.0.0");
		const { reports, text } = doctor(root, "1.0.0");
		expect(reports.every((r) => r.trust === undefined)).toBe(true);
		expect(text).not.toContain("trust");
	});

	it("init --agents codex ends with the same fix", () => {
		const lines: string[] = [];
		initAgents(agentProject(), {
			agents: ["codex"],
			write: true,
			version: "1.0.0",
			skillsDir,
			log: (l) => lines.push(l),
		});
		const text = lines.join("\n");
		expect(text).toContain(
			"open codex in this project, run /hooks and trust the codeatlas-ui hooks"
		);
		expect(text).toContain("codeatlas-ui doctor --agents");
	});
});
