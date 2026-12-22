import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BAD, BIN, project, put, setup, sh } from "../_helpers/agent-project.ts";

// #1586, #1596: the exact command each agent's hook file holds runs in a real git project against `dist/`, and its
// stdout is the envelope the agent reads.

/** Every `command` string in a hooks object, whatever the agent nests it under. */
const hookCommands = (node: unknown): string[] =>
	typeof node !== "object" || node === null
		? []
		: Object.entries(node).flatMap(([k, v]) =>
				k === "command" && typeof v === "string" ? [v] : hookCommands(v)
			);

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
		await handlers.session_start({}, { cwd: root });
		expect(existsSync(join(root, ".codeatlas/check-baseline.json"))).toBe(true);
		put(root, "src/new.svelte", BAD);
		const out = (await handlers.tool_result({ toolName: "edit" }, { cwd: root })) as {
			additionalContext: string;
		};
		expect(out.additionalContext).toContain("src/new.svelte:4:9 unknown-prop");
		expect(out.additionalContext).not.toContain("src/old.svelte");
	}, 60_000);
});
