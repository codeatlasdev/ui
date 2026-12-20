import { afterAll, describe, expect, it } from "bun:test";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { initAgents } from "../../src/cli/agents/index.ts";

// #1586, #1596: what `init --agents` writes, loaded by the real agents and driven through the real built CLI.
// Hooks: the exact command each agent's hook file holds runs in a real git project against `dist/`, and its stdout is
// the envelope the agent reads. Agents: `claude`, `codex` and `omp` are asked to load the files (a skipped test names
// the missing binary). OpenCode has no listing that does not start its shared background server, so it is checked by
// hand only (`CA_E2E_OPENCODE=1` runs it).

const PKG = join(import.meta.dir, "../..");
const BIN = join(PKG, "dist/bin/codeatlas-ui.js");
const made: string[] = [];
const dir = (prefix: string) => {
	const d = mkdtempSync(join(tmpdir(), prefix));
	made.push(d);
	return d;
};
afterAll(() => {
	for (const d of made) rmSync(d, { recursive: true, force: true });
});

const has = (bin: string) => Bun.which(bin) !== null;
const put = (root: string, path: string, text: string) => {
	mkdirSync(dirname(join(root, path)), { recursive: true });
	writeFileSync(join(root, path), text);
};
const sh = (cwd: string, command: string, env: Record<string, string> = {}) => {
	const r = Bun.spawnSync(["sh", "-c", command], { cwd, env: { ...process.env, ...env } });
	return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
};

const BAD = `<script>\n  import { Button } from "@codeatlasdev/ui";\n</script>\n<Button varient="filled">Save</Button>\n`;

/** A git project that depends on the package: `node_modules/.bin/codeatlas-ui` is the built bin. */
function project(): string {
	const root = dir("ca-agents-e2e-");
	put(
		root,
		"package.json",
		JSON.stringify({ devDependencies: { "@sveltejs/kit": "^2", "@codeatlasdev/ui": "*" } })
	);
	put(root, "src/old.svelte", BAD);
	mkdirSync(join(root, "node_modules/.bin"), { recursive: true });
	symlinkSync(BIN, join(root, "node_modules/.bin/codeatlas-ui"));
	sh(root, "git init -q . && git add -A && git -c user.email=a@b -c user.name=n commit -qm init");
	return root;
}

/** Every `command` string in a hooks object, whatever the agent nests it under. */
const hookCommands = (node: unknown): string[] =>
	typeof node !== "object" || node === null
		? []
		: Object.entries(node).flatMap(([k, v]) =>
				k === "command" && typeof v === "string" ? [v] : hookCommands(v)
			);

const setup = (root: string, agents: string[]) =>
	initAgents(root, { agents, write: true, env: { home: "", path: "" }, log: () => {} });

describe("the hook command each agent runs, against the built CLI", () => {
	const AGENTS = [
		{
			agent: "claude",
			file: ".claude/settings.json",
			env: (r: string) => ({ CLAUDE_PROJECT_DIR: r }),
			context: (o: any) => o.hookSpecificOutput?.additionalContext,
		},
		{
			agent: "codex",
			file: ".codex/hooks.json",
			env: () => ({}),
			context: (o: any) => o.hookSpecificOutput?.additionalContext,
		},
		{
			agent: "gemini",
			file: ".gemini/settings.json",
			env: (r: string) => ({ GEMINI_PROJECT_DIR: r }),
			context: (o: any) => o.hookSpecificOutput?.additionalContext,
		},
		{
			agent: "cursor",
			file: ".cursor/hooks.json",
			env: () => ({}),
			context: (o: any) => o.additional_context,
		},
		{
			agent: "copilot",
			file: ".github/hooks/codeatlas-ui.json",
			env: () => ({}),
			context: (o: any) => o.additionalContext,
		},
	];
	for (const { agent, file, env, context } of AGENTS) {
		it(`${agent}: baseline at start, the new defect after an edit, nothing for the old one`, () => {
			if (!existsSync(BIN)) throw new Error("dist/ is missing: run `bun run build` in packages/ui");
			const root = project();
			setup(root, [agent]);
			const commands = hookCommands(JSON.parse(readFileSync(join(root, file), "utf8")).hooks);
			const pick = (emit: string) =>
				commands.find((c) => new RegExp(`--emit ${emit}$`).test(c)) as string;
			const e = env(root);

			const start = sh(root, pick(`${agent}-start`), e);
			expect(start.code, start.err).toBe(0);
			expect(JSON.stringify(JSON.parse(start.out))).toContain("codeatlas-ui");
			expect(existsSync(join(root, ".codeatlas/check-baseline.json"))).toBe(true);

			put(root, "src/new.svelte", BAD);
			const edit = sh(root, pick(agent), e);
			expect(edit.code, edit.err).toBe(0);
			const text = context(JSON.parse(edit.out)) as string;
			expect(text).toContain("src/new.svelte:4:9 unknown-prop");
			expect(text).not.toContain("src/old.svelte");

			sh(root, "rm src/new.svelte");
			expect(sh(root, pick(agent), e).out.trim()).toBe("{}");
		}, 60_000);
	}

	it("omp: the generated module runs the same CLI and returns its text as additionalContext", async () => {
		if (!existsSync(BIN)) throw new Error("dist/ is missing: run `bun run build` in packages/ui");
		const root = project();
		setup(root, ["omp"]);
		const handlers: Record<string, (e: unknown, c: unknown) => unknown> = {};
		const mod = await import(`${join(root, ".omp/hooks/post/codeatlas-ui.ts")}?${Date.now()}`);
		mod.default({ on: (n: string, f: (e: unknown, c: unknown) => unknown) => (handlers[n] = f) });
		handlers.session_start({}, { cwd: root });
		expect(existsSync(join(root, ".codeatlas/check-baseline.json"))).toBe(true);
		put(root, "src/new.svelte", BAD);
		const out = handlers.tool_result({ toolName: "edit" }, { cwd: root }) as {
			additionalContext: string;
		};
		expect(out.additionalContext).toContain("src/new.svelte:4:9 unknown-prop");
		expect(out.additionalContext).not.toContain("src/old.svelte");
	}, 60_000);
});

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
