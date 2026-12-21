import { afterAll, describe, expect, it } from "bun:test";
import { chmodSync, existsSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { initAgents } from "../../src/cli/agents/index.ts";
import {
	BASELINE_FILE,
	makeBaseline,
	readBaseline,
	withoutBaseline,
} from "../../src/cli/check/baseline.ts";
import { check } from "../../src/cli/check/command.ts";
import { STOP_ROUNDS } from "../../src/cli/check/emit.ts";
import { checkSource } from "../../src/cli/check/source.ts";
import { cleanTmp } from "../_helpers/tmp";
import {
	agentProject,
	BAD,
	catalog,
	fakeGit,
	fakeSkills,
	GOOD,
	read,
	write,
} from "./agents-helpers";

afterAll(cleanTmp);

type Json = Record<string, any>;
const skillsDir = fakeSkills();
const NEW_FINDING = "src/new.svelte:4:9 unknown-prop";
const OLD_FINDING = "src/old.svelte:4:9 unknown-prop";

/** What each agent's hook runtime reads from our hook files, per the vendors' schemas (AgentFormats.md). */
interface Spec {
	file: string;
	/** The event of each moment, in the agent's own spelling. */
	events: { start: string; edit: string; stop: string };
	/** The commands registered for `event`. */
	commands: (settings: Json, event: string) => string[];
	/** The matcher registered for `event`. */
	matcher: (settings: Json, event: string) => string | undefined;
	/** A tool name the edit hook must fire for, and one it must not. */
	fires: string[];
	ignores: string[];
	/** The text the model reads from an after-edit envelope, with the keys the agent allows at the top. */
	context: (out: Json) => string | undefined;
	allowed: string[];
	/** The stop envelope that makes the agent continue, and the text it carries. */
	continues: (out: Json) => string | undefined;
	/** Anchored like Copilot's matcher (`^(?:...)$`) or a plain regex search. */
	anchored: boolean;
}

const grouped = (event: string, s: Json) => (s.hooks?.[event] ?? []) as Json[];
const groupedCommands = (s: Json, e: string) =>
	grouped(e, s).flatMap((g) => g.hooks.map((h: Json) => h.command));
const flat = (s: Json, e: string) => (s.hooks?.[e] ?? []) as Json[];

const SPECS: Record<string, Spec> = {
	claude: {
		file: ".claude/settings.json",
		events: { start: "SessionStart", edit: "PostToolUse", stop: "Stop" },
		commands: groupedCommands,
		matcher: (s, e) => grouped(e, s)[0]?.matcher,
		fires: ["Edit", "Write"],
		ignores: ["Bash", "Read"],
		context: (o) => o.hookSpecificOutput?.additionalContext,
		allowed: ["hookSpecificOutput"],
		continues: (o) => (o.decision === "block" ? o.reason : undefined),
		anchored: false,
	},
	codex: {
		file: ".codex/hooks.json",
		events: { start: "SessionStart", edit: "PostToolUse", stop: "Stop" },
		commands: groupedCommands,
		matcher: (s, e) => grouped(e, s)[0]?.matcher,
		// Codex reports an apply_patch edit under that name and accepts the Edit and Write aliases
		fires: ["apply_patch", "Edit", "Write"],
		ignores: ["Bash"],
		context: (o) => o.hookSpecificOutput?.additionalContext,
		allowed: ["hookSpecificOutput"],
		continues: (o) => (o.decision === "block" ? o.reason : undefined),
		anchored: false,
	},
	gemini: {
		file: ".gemini/settings.json",
		events: { start: "SessionStart", edit: "AfterTool", stop: "AfterAgent" },
		commands: groupedCommands,
		matcher: (s, e) => grouped(e, s)[0]?.matcher,
		fires: ["write_file", "replace"],
		ignores: ["read_file", "run_shell_command"],
		context: (o) => o.hookSpecificOutput?.additionalContext,
		allowed: ["hookSpecificOutput"],
		continues: (o) => (o.decision === "deny" ? o.reason : undefined),
		anchored: false,
	},
	cursor: {
		file: ".cursor/hooks.json",
		events: { start: "sessionStart", edit: "postToolUse", stop: "stop" },
		commands: (s, e) => flat(s, e).map((h) => h.command),
		matcher: (s, e) => flat(s, e)[0]?.matcher,
		fires: ["Write"],
		ignores: ["Shell", "Read"],
		context: (o) => o.additional_context,
		allowed: ["additional_context"],
		continues: (o) => o.followup_message,
		anchored: false,
	},
	copilot: {
		file: ".github/hooks/codeatlas-ui.json",
		events: { start: "sessionStart", edit: "postToolUse", stop: "agentStop" },
		commands: (s, e) => flat(s, e).map((h) => h.command),
		matcher: (s, e) => flat(s, e)[0]?.matcher,
		fires: ["edit", "create", "apply_patch"],
		ignores: ["bash", "view"],
		context: (o) => o.additionalContext,
		allowed: ["additionalContext"],
		continues: (o) => (o.decision === "block" ? o.reason : undefined),
		anchored: true,
	},
};

const emitOf = (command: string) => /--emit ([a-z-]+)/.exec(command)?.[1] as string;

describe("hook round trip per agent: a planted defect, a baseline, a clean file", () => {
	for (const [agent, spec] of Object.entries(SPECS)) {
		describe(agent, () => {
			const set = () => {
				const root = agentProject({ "src/old.svelte": BAD, "src/new.svelte": GOOD });
				initAgents(root, {
					agents: [agent],
					write: true,
					version: "9.9.9",
					skillsDir,
					log: () => {},
				});
				return root;
			};
			const hookFor = (root: string, moment: keyof Spec["events"]) => {
				const settings = JSON.parse(read(root, spec.file));
				const commands = spec.commands(settings, spec.events[moment]);
				expect(commands, `${agent} ${moment}`).toHaveLength(1);
				return { command: commands[0], matcher: spec.matcher(settings, spec.events[moment]) };
			};
			/** Runs the command the agent would run, in process, with `stdin` as the hook input. */
			const fire = async (
				root: string,
				command: string,
				changed: string[],
				stdin = "{}",
				now = 1
			): Promise<{ raw: string; out: Json }> => {
				const lines: string[] = [];
				const target = emitOf(command);
				const code = await check(
					{ targets: [], changed: !target.endsWith("-start"), emit: target },
					{
						cwd: root,
						catalog: () => catalog,
						out: (t) => lines.push(t),
						err: () => {},
						readStdin: async () => stdin,
						git: fakeGit(
							() => ["src/old.svelte", "src/new.svelte"],
							() => changed
						),
						spill: () => "/tmp/full.txt",
						now: () => now,
					}
				);
				expect(code, command).toBe(0);
				return { raw: lines.join("\n"), out: JSON.parse(lines.join("\n") || "{}") };
			};
			const BOTH = ["src/old.svelte", "src/new.svelte"];

			it("registers the edit hook for the tools that edit a file, and only those", () => {
				const { matcher } = hookFor(set(), "edit");
				expect(matcher).toBeTruthy();
				const re = new RegExp(spec.anchored ? `^(?:${matcher})$` : `^(?:${matcher})$`);
				for (const t of spec.fires) expect(re.test(t), `${agent} fires for ${t}`).toBe(true);
				for (const t of spec.ignores) expect(re.test(t), `${agent} ignores ${t}`).toBe(false);
			});

			it("names the package in every command and points the hooks at --emit of its own agent", () => {
				const root = set();
				for (const moment of ["start", "edit", "stop"] as const) {
					const { command } = hookFor(root, moment);
					expect(command).toContain("node_modules/.bin/codeatlas-ui check");
					expect(command).not.toContain("bunx codeatlas-ui");
					expect(emitOf(command)).toBe(moment === "edit" ? agent : `${agent}-${moment}`);
				}
			});

			it("session start records the baseline and answers in the agent's envelope", async () => {
				const root = set();
				const { out } = await fire(root, hookFor(root, "start").command, []);
				const text = JSON.stringify(out);
				expect(text).toContain("codeatlas-ui");
				expect(
					Object.keys(out).every(
						(k) =>
							k === "hookSpecificOutput" || k === "additionalContext" || k === "additional_context"
					)
				).toBe(true);
				const baseline = readBaseline(root);
				expect(baseline).not.toBeNull();
				expect(Object.values(baseline?.findings ?? {})).toEqual([1]);
			});

			it("after an edit: the new defect is in the envelope, the old one is not", async () => {
				const root = set();
				await fire(root, hookFor(root, "start").command, []);
				write(root, "src/new.svelte", BAD);
				const { out } = await fire(root, hookFor(root, "edit").command, BOTH);
				expect(Object.keys(out).sort()).toEqual(spec.allowed);
				const context = spec.context(out) as string;
				expect(context).toContain(NEW_FINDING);
				expect(context).not.toContain(OLD_FINDING);
				expect(context).toContain(
					"1 finding already there when the session started is not listed."
				);
			});

			it("after an edit to a file that was already broken: nothing", async () => {
				const root = set();
				await fire(root, hookFor(root, "start").command, []);
				write(root, "src/old.svelte", `${BAD}\n<!-- touched -->\n`);
				const { raw } = await fire(root, hookFor(root, "edit").command, ["src/old.svelte"]);
				expect(raw).toBe("{}");
			});

			it("a defect moved by an edit above it is still the old one, not a new one", async () => {
				const root = set();
				await fire(root, hookFor(root, "start").command, []);
				write(root, "src/old.svelte", `<!-- one -->\n<!-- two -->\n${BAD}`);
				const { raw } = await fire(root, hookFor(root, "edit").command, ["src/old.svelte"]);
				expect(raw).toBe("{}");
			});

			it("a clean file: empty envelope", async () => {
				const root = set();
				await fire(root, hookFor(root, "start").command, []);
				write(root, "src/new.svelte", `${GOOD}<!-- edited -->\n`);
				expect((await fire(root, hookFor(root, "edit").command, ["src/new.svelte"])).raw).toBe(
					"{}"
				);
			});

			it("without a baseline every finding is listed, and the message says so", async () => {
				const root = set();
				const { out } = await fire(root, hookFor(root, "edit").command, BOTH);
				const context = spec.context(out) as string;
				expect(context).toContain(OLD_FINDING);
				expect(context).toContain("No session baseline");
				expect(existsSync(join(root, BASELINE_FILE))).toBe(false);
			});

			it(`the stop hook sends the agent back ${STOP_ROUNDS} times, then lets it finish with the findings`, async () => {
				const root = set();
				await fire(root, hookFor(root, "start").command, []);
				write(root, "src/new.svelte", BAD);
				const stop = hookFor(root, "stop").command;
				for (let round = 1; round <= STOP_ROUNDS; round++) {
					const { out } = await fire(
						root,
						stop,
						BOTH,
						JSON.stringify({ stop_hook_active: round > 1, loop_count: round - 1 }),
						round
					);
					expect(spec.continues(out), `${agent} round ${round}`).toContain(NEW_FINDING);
				}
				const last = await fire(
					root,
					stop,
					BOTH,
					JSON.stringify({ stop_hook_active: true, loop_count: STOP_ROUNDS }),
					9
				);
				expect(spec.continues(last.out)).toBeUndefined();
				// once fixed, the stop is let through with nothing to say
				write(root, "src/new.svelte", GOOD);
				expect((await fire(root, stop, BOTH, "{}", 10)).raw).toBe("{}");
			});
		});
	}
});

describe("the session baseline", () => {
	const finding = (file: string, line: number, measured = "`Button` has no prop `varient`") =>
		checkSource(
			file,
			BAD.replace("varient", measured.includes("varient") ? "varient" : "x"),
			catalog,
			{
				guard: false,
			}
		).map((f) => ({ ...f, source: { ...f.source, line }, measured }))[0];
	const result = (...findings: ReturnType<typeof finding>[]) => ({
		files: [],
		findings,
		errors: [],
	});

	it("hides what was there, by file, rule and what was measured, whatever its line", () => {
		const old = result(finding("a.svelte", 4));
		const baseline = makeBaseline(old);
		const moved = withoutBaseline(result(finding("a.svelte", 9)), baseline);
		expect(moved.result.findings).toEqual([]);
		expect(moved.hidden).toBe(1);
	});

	it("counts occurrences: a copy of an old defect is a new one", () => {
		const baseline = makeBaseline(result(finding("a.svelte", 4)));
		const rest = withoutBaseline(result(finding("a.svelte", 4), finding("a.svelte", 6)), baseline);
		expect(rest.result.findings).toHaveLength(1);
		expect(rest.hidden).toBe(1);
	});

	it("a different file, rule or measured value is new", () => {
		const baseline = makeBaseline(result(finding("a.svelte", 4)));
		expect(withoutBaseline(result(finding("b.svelte", 4)), baseline).result.findings).toHaveLength(
			1
		);
		expect(
			withoutBaseline(result(finding("a.svelte", 4, "`Button` has no prop `colour`")), baseline)
				.result.findings
		).toHaveLength(1);
	});

	it("keeps a file that already did not parse out of the news too, and reports a new one", () => {
		const broken = {
			files: [],
			findings: [],
			errors: [{ file: "a.svelte", message: "does not parse: x" }],
		};
		const baseline = makeBaseline(broken);
		expect(withoutBaseline(broken, baseline).result.errors).toEqual([]);
		const other = { ...broken, errors: [{ file: "b.svelte", message: "does not parse: x" }] };
		expect(withoutBaseline(other, baseline).result.errors).toHaveLength(1);
	});

	it("reads nothing from a file that is not a baseline, and gives all findings", async () => {
		const root = agentProject({ "src/old.svelte": BAD });
		write(root, BASELINE_FILE, '{"version":2}');
		expect(readBaseline(root)).toBeNull();
		write(root, BASELINE_FILE, "not json");
		expect(readBaseline(root)).toBeNull();
	});

	it("`check --baseline` records the whole project and prints how many, `--changed` or files are refused with it", async () => {
		const root = agentProject({ "src/old.svelte": BAD, "src/new.svelte": GOOD });
		const out: string[] = [];
		const err: string[] = [];
		const env = {
			cwd: root,
			catalog: () => catalog,
			out: (t: string) => out.push(t),
			err: (t: string) => err.push(t),
			git: fakeGit(
				() => ["src/old.svelte", "src/new.svelte"],
				() => []
			),
		};
		expect(await check({ targets: [], changed: false, baseline: true }, env)).toBe(0);
		expect(out[0]).toBe(`baseline: 1 finding in 2 files recorded in ${BASELINE_FILE}`);
		expect(JSON.parse(read(root, BASELINE_FILE)).version).toBe(1);
		expect(await check({ targets: [], changed: true, baseline: true }, env)).toBe(1);
		expect(err[0]).toContain("--baseline checks the whole project");
	});

	it("a session start clears the stop count of the session before", async () => {
		const root = agentProject({ "src/old.svelte": BAD });
		write(root, ".codeatlas/check-stop.json", JSON.stringify({ rounds: 3, at: 1 }));
		await check(
			{ targets: [], changed: false, emit: "claude-start" },
			{
				cwd: root,
				catalog: () => catalog,
				out: () => {},
				err: () => {},
				git: fakeGit(
					() => ["src/old.svelte"],
					() => []
				),
			}
		);
		expect(existsSync(join(root, ".codeatlas/check-stop.json"))).toBe(false);
	});
});

describe("the omp hook module", () => {
	const setup = () => {
		const root = agentProject({}, true);
		initAgents(root, { agents: ["omp"], write: true, version: "9.9.9", skillsDir, log: () => {} });
		// a stand-in for the CLI: it records its arguments and prints a canned finding
		write(
			root,
			"node_modules/.bin/codeatlas-ui",
			`#!/bin/sh\necho "$@" >> "${join(root, "calls.log")}"\ncase "$*" in *omp-start*) echo "start text" ;; *) echo "codeatlas-ui check: 1 finding in 1 file." ;; esac\n`
		);
		chmodSync(join(root, "node_modules/.bin/codeatlas-ui"), 0o755);
		return root;
	};
	const load = async (root: string) => {
		const handlers: Record<string, (e: Json, c?: Json) => unknown> = {};
		const mod = await import(`${join(root, ".omp/hooks/post/codeatlas-ui.ts")}?${Math.random()}`);
		mod.default({
			on: (name: string, fn: (e: Json, c?: Json) => unknown) => (handlers[name] = fn),
		});
		return handlers;
	};
	const calls = (root: string) =>
		existsSync(join(root, "calls.log"))
			? readFileSync(join(root, "calls.log"), "utf8").trim().split("\n")
			: [];

	it("returns the findings as additionalContext after an edit or a write, and nothing after a read", async () => {
		const root = setup();
		const h = await load(root);
		expect(await h.tool_result({ toolName: "edit" }, { cwd: root })).toEqual({
			additionalContext: "codeatlas-ui check: 1 finding in 1 file.",
		});
		expect(await h.tool_result({ toolName: "write" }, { cwd: root })).toBeDefined();
		expect(await h.tool_result({ toolName: "read" }, { cwd: root })).toBeUndefined();
		expect(await h.tool_result({ toolName: "edit", isError: true }, { cwd: root })).toBeUndefined();
		expect(calls(root)).toEqual(["check --changed --emit omp", "check --changed --emit omp"]);
	}, 15000);

	// #1809: the start text (it also records the baseline) is injected once, before the first real prompt.
	it("records the baseline at session start and injects the start text once, not on a revive", async () => {
		const root = setup();
		const h = await load(root);
		const ctx = { cwd: root, sessionManager: { getSessionId: () => "s1" } };
		await h.session_start({}, ctx);
		expect(calls(root)).toEqual(["check --emit omp-start"]);
		expect(await h.before_agent_start({ reason: "revive" }, ctx)).toBeUndefined();
		expect(await h.before_agent_start({ reason: "prompt" }, ctx)).toEqual({
			message: { customType: "codeatlas-ui", content: "start text", display: false },
		});
		expect(await h.before_agent_start({ reason: "prompt" }, ctx)).toBeUndefined();
	}, 15000);

	// #1809: after `bun update` without re-running init, the next session says the hook is stale.
	it("says in the start text when the installed package is newer than the hook", async () => {
		const root = setup();
		write(
			root,
			"node_modules/@codeatlasdev/ui/package.json",
			JSON.stringify({ version: "9.9.10" })
		);
		const h = await load(root);
		const ctx = { cwd: root, sessionManager: { getSessionId: () => "s2" } };
		await h.session_start({}, ctx);
		const { message } = (await h.before_agent_start({ reason: "prompt" }, ctx)) as {
			message: { content: string };
		};
		expect(message.content).toContain("start text");
		expect(message.content).toContain("written by 9.9.9 and the project has 9.9.10");
		expect(message.content).toContain("codeatlas-ui init --agents omp --write");
	}, 15000);

	// #1809: omp's `session_stop` gates the end of the turn like every other agent's stop hook.
	it("sends the turn back at stop while findings are left", async () => {
		const root = setup();
		expect(await (await load(root)).session_stop({}, { cwd: root })).toEqual({
			continue: true,
			additionalContext: "codeatlas-ui check: 1 finding in 1 file.",
		});
		expect(calls(root)).toEqual(["check --changed --emit omp-stop"]);
	}, 15000);

	it("says nothing when the check fails to run", async () => {
		const root = setup();
		unlinkSync(join(root, "node_modules/.bin/codeatlas-ui"));
		write(root, "node_modules/.bin/codeatlas-ui", "#!/bin/sh\nexit 1\n");
		chmodSync(join(root, "node_modules/.bin/codeatlas-ui"), 0o755);
		const h = await load(root);
		expect(await h.tool_result({ toolName: "edit" }, { cwd: root })).toBeUndefined();
		expect(await h.session_stop({}, { cwd: root })).toBeUndefined();
	}, 15000);
});
