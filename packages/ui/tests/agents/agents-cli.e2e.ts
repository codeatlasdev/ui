import { describe, expect, it } from "bun:test";
import { realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dir, project, setup, sh } from "../_helpers/agent-project.ts";

// #1586, #1596: `claude`, `codex` and `omp` are asked to load what `init --agents` writes (a skipped test names the
// missing binary). The hook commands themselves are in agents-hook-commands.slow.ts. OpenCode has no listing that does
// not start its shared background server, so it is checked by hand only (`CA_E2E_OPENCODE=1` runs it).

const has = (bin: string) => Bun.which(bin) !== null;

describe("the real agents load what init --agents wrote", () => {
	it.skipIf(!has("claude"))(
		"claude reads the MCP server from .mcp.json",
		() => {
			const root = project();
			setup(root, ["claude"]);
			const config = dir("ca-claude-home-");
			const r = sh(root, "claude mcp list", { CLAUDE_CONFIG_DIR: config });
			expect(r.out + r.err).toContain("codeatlas-ui: npx -y -p @codeatlasdev/ui@");
			expect(r.out).toContain("ca-ui-mcp");
		},
		90_000
	);

	it.skipIf(!has("codex"))(
		"codex loads the config, lists the server and finds the config consistent",
		() => {
			const root = project();
			setup(root, ["codex"]);
			const home = dir("ca-codex-home-");
			// Codex reads a project's .codex/config.toml only when the project is trusted
			writeFileSync(
				join(home, "config.toml"),
				`[projects."${realpathSync(root)}"]\ntrust_level = "trusted"\n`
			);
			const list = sh(root, "codex mcp list", { CODEX_HOME: home });
			expect(list.out).toMatch(
				/codeatlas-ui\s+npx\s+-y -p @codeatlasdev\/ui@\S+ ca-ui-mcp\s+.*enabled/
			);
			const doctor = JSON.parse(sh(root, "codex doctor --json", { CODEX_HOME: home }).out);
			expect(doctor.checks["config.load"].status).toBe("ok");
			expect(doctor.checks["mcp.config"].status).toBe("ok");
		},
		120_000
	);

	it.skipIf(!has("omp"))(
		"omp finds the skills in .agents/skills and the command skills by name",
		() => {
			const root = project();
			setup(root, ["omp"]);
			for (const name of ["codeatlas-ui", "ca-build-screen", "ca-audit"]) {
				const r = sh(root, `omp read skill://${name}`);
				expect(r.out, name).toContain(`.agents/skills/${name}/SKILL.md`);
				expect(r.out, name).toContain(`name: ${name}`);
			}
		},
		90_000
	);

	it.skipIf(!process.env.CA_E2E_OPENCODE || !has("opencode"))(
		"opencode connects to the MCP server of opencode.json",
		() => {
			const root = project();
			setup(root, ["opencode"]);
			try {
				const r = sh(root, "opencode mcp list");
				expect(r.out + r.err).toContain("codeatlas-ui");
			} finally {
				sh(root, "opencode service stop");
			}
		},
		120_000
	);
});
