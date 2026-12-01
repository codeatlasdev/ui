import { afterAll, describe, expect, it } from "bun:test";
import { runAgentsDoctor } from "../src/cli/agents/doctor.ts";
import { initAgents } from "../src/cli/agents/index.ts";
import { agentProject, fakeSkills, read, write } from "./agents-helpers";
import { cleanTmp } from "./tmp";

afterAll(cleanTmp);

const skillsDir = fakeSkills();
const init = (root: string, agents: string[], version: string) =>
	initAgents(root, { agents, write: true, version, skillsDir, log: () => {} });
const doctor = (root: string, version: string) => {
	const lines: string[] = [];
	const { reports } = runAgentsDoctor(root, { version, skillsDir, log: (l) => lines.push(l) });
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
