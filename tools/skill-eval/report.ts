import { armLabel } from "./layer.ts";
import { byRule } from "./score.ts";
import type { Cell, Finding, Pair, Report, RunResult, Stat } from "./types.ts";

// The markdown report of `docs/ax-eval/<date>-<label>.md`: conditions first, then the numbers, then every run
// that did not work, then what the library itself did wrong.

const num = (x: number | undefined, d = 1) => (x === undefined ? "–" : x.toFixed(d));
const pm = (s: Stat | null, d = 1) =>
	s ? (s.sd === null ? num(s.mean, d) : `${num(s.mean, d)} ± ${num(s.sd, d)}`) : "–";
const pct = (x: number) => `${Math.round(x * 100)}%`;
const signed = (s: Stat | null, d = 1) => (s ? `${s.mean >= 0 ? "+" : ""}${pm(s, d)}` : "–");
const hours = (ms: number) => `${(ms / 3_600_000).toFixed(1)} h`;

function conditions(r: Report): string[] {
	const c = r.conditions;
	const versions = Object.entries(c.cliVersions)
		.map(([k, v]) => `${k} ${v}`)
		.join(", ");
	return [
		`- Date: ${c.date}; commit: \`${c.commit}\`; machine: ${c.machine}`,
		`- CLIs: ${versions}`,
		`- Models: ${c.models.join(", ")}`,
		`- Arms: ${c.arms.join(", ")}; repetitions per cell: ${c.reps}; briefs in: ${c.langs.join(", ")} (alternating by repetition, the same in both arms)`,
		`- Tasks: ${c.tasks.join(", ")}`,
		`- Agent layer of the \`with\` arm: ${c.agentLayer ?? `a manual copy of \`${c.skillDir}\` and a hand-written MCP entry (before \`init --agents\`)`}; concurrency ${c.concurrency}; timeout per run ${Math.round(c.timeoutMs / 60000)} min`,
		...c.notes.map((n) => `- ${n}`),
	];
}

function cellRow(c: Cell): string {
	return `| ${c.task} | ${c.model} | ${armLabel(c.arm, c.variant)} | ${c.n} | ${pct(c.renderRate)} | ${pct(c.buildRate)} | ${pm(c.errors)} | ${pm(c.warns)} | ${pm(c.score)} | ${c.recall ? pm(c.recall, 2) : "–"} | ${c.introduced ? pm(c.introduced) : "–"} | ${Math.round(c.wallMs / 1000)} s | ${c.costUsd === null ? "–" : `$${c.costUsd.toFixed(2)}`} |`;
}

function pairRow(p: Pair): string {
	return `| ${p.task} | ${p.model} | ${armLabel("with", p.variant)} | ${p.n} | ${signed(p.score)} | ${signed(p.errors)} | ${signed(p.warns)} | ${p.recall ? signed(p.recall, 2) : "–"} | ${p.wins}/${p.ties}/${p.losses} |`;
}

function rulesTable(results: RunResult[]): string[] {
	const out = ["| rule | without (error / warn) | with (error / warn) |", "|---|---|---|"];
	const tally = (arm: string) =>
		byRule(results.filter((r) => r.arm === arm).flatMap((r) => r.findings));
	const a = tally("without");
	const b = tally("with");
	const rules = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort(
		(x, y) =>
			(b[y]?.error ?? 0) +
			(b[y]?.warn ?? 0) +
			(a[y]?.error ?? 0) +
			(a[y]?.warn ?? 0) -
			((b[x]?.error ?? 0) + (b[x]?.warn ?? 0) + (a[x]?.error ?? 0) + (a[x]?.warn ?? 0))
	);
	for (const rule of rules.slice(0, 15))
		out.push(
			`| ${rule} | ${a[rule]?.error ?? 0} / ${a[rule]?.warn ?? 0} | ${b[rule]?.error ?? 0} / ${b[rule]?.warn ?? 0} |`
		);
	return out;
}

/** Library-owned findings grouped by rule and the shape of the message (numbers and quoted text removed), with a few examples. */
function libraryRows(found: { x: RunResult; f: Finding }[]): string {
	if (!found.length) return "None (no finding with `owner: library`).";
	const shape = (m: string) =>
		m
			.replace(/"[^"]*"/g, '"…"')
			.replace(/\d+(\.\d+)?/g, "N")
			.replace(/(?:[a-z-]+(?::nth-of-type\(N\))?\s*>\s*)+[a-z-]+(?::nth-of-type\(N\))?/g, "<path>");
	const groups = new Map<
		string,
		{ f: Finding; runs: Set<string>; n: number; tasks: Set<string> }
	>();
	for (const { x, f } of found) {
		const key = `${f.rule}|${shape(f.measured)}`;
		const g = groups.get(key) ?? { f, runs: new Set(), n: 0, tasks: new Set() };
		g.runs.add(x.id);
		g.tasks.add(x.task);
		g.n += 1;
		groups.set(key, g);
	}
	const rows = [...groups.values()]
		.sort((a, b) => b.runs.size - a.runs.size || b.n - a.n)
		.slice(0, 12);
	return [
		"| rule | what the audit measured (one example) | findings | runs | tasks |",
		"|---|---|---|---|---|",
		...rows.map(
			(g) =>
				`| \`${g.f.rule}\` | ${g.f.measured.replace(/\|/g, "\\|").slice(0, 150)} (owner: library) | ${g.n} | ${g.runs.size} | ${g.tasks.size} |`
		),
	].join("\n");
}

function activityRows(results: RunResult[]): string[] {
	const out = [
		"| model | arm | runs | read the skill | MCP calls (mean) | ran `check` | ran `audit` | tool calls (mean) | tokens in / out (mean) |",
		"|---|---|---|---|---|---|---|---|---|",
	];
	const groups = new Map<string, RunResult[]>();
	for (const r of results)
		groups.set(`${r.model}|${armLabel(r.arm, r.variant)}`, [
			...(groups.get(`${r.model}|${armLabel(r.arm, r.variant)}`) ?? []),
			r,
		]);
	const mean = (rows: RunResult[], pick: (r: RunResult) => number | undefined) => {
		const v = rows.flatMap((r) => (pick(r) === undefined ? [] : [pick(r) as number]));
		return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined;
	};
	for (const [key, rows] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
		const [model, arm] = key.split("|");
		const share = (f: (r: RunResult) => boolean) => pct(rows.filter(f).length / rows.length);
		const tin = mean(rows, (r) => r.usage.inputTokens);
		const tout = mean(rows, (r) => r.usage.outputTokens);
		out.push(
			`| ${model} | ${arm} | ${rows.length} | ${share((r) => r.activity.skills.length > 0)} | ${num(mean(rows, (r) => r.activity.mcpCalls))} | ${share((r) => r.activity.ranCheck)} | ${share((r) => r.activity.ranAudit)} | ${num(mean(rows, (r) => r.activity.toolCalls))} | ${tin === undefined ? "–" : `${Math.round(tin / 1000)}k / ${Math.round((tout ?? 0) / 100) / 10}k`} |`
		);
	}
	return out;
}

function hookRows(results: RunResult[]): string[] {
	const out = [
		"| model | arm | runs | SessionStart / PostToolUse / Stop per run | Stop blocks per run | findings fed back per run | let go with findings | baseline file written |",
		"|---|---|---|---|---|---|---|---|",
	];
	const groups = new Map<string, RunResult[]>();
	const key = (r: RunResult) => `${r.model}|${armLabel(r.arm, r.variant)}`;
	for (const r of results.filter((x) => x.arm === "with"))
		groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);
	for (const [group, rows] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
		const [model, arm] = group.split("|");
		const hooked = rows.filter((r) => r.activity.hooks);
		if (!hooked.length) {
			out.push(
				`| ${model} | with | ${rows.length} | not recorded (runs before \`init --agents\`) | – | – | – | – |`
			);
			continue;
		}
		const m = (f: (h: NonNullable<RunResult["activity"]["hooks"]>) => number) =>
			num(hooked.reduce((a, r) => a + f(r.activity.hooks as never), 0) / hooked.length);
		const seen = hooked[0].activity.hooks?.source === "stream";
		const baseline = hooked.filter((r) => r.activity.hooks?.baselineWritten).length;
		out.push(
			`| ${model} | ${arm} | ${hooked.length} | ${seen ? `${m((h) => h.sessionStart)} / ${m((h) => h.postToolUse)} / ${m((h) => h.stop)}` : `${m((h) => h.sessionStart)} (in the session record) / not observable / not observable`} | ${m((h) => h.stopBlocks)} | ${m((h) => h.fedBack)} | ${seen ? m((h) => h.released) : "–"} | ${baseline}/${hooked.length} |`
		);
	}
	for (const [group, rows] of groups) {
		const [model, arm] = group.split("|");
		const hooked = rows.filter((r) => r.activity.hooks?.source === "rollout");
		const silent = hooked.filter((r) => r.activity.hooks && !r.activity.hooks.baselineWritten);
		if (silent.length)
			out.push(
				"",
				`${model} ${arm}: the hooks did not run in ${silent.length} of ${hooked.length} runs: the SessionStart hook leaves \`.codeatlas/check-baseline.json\` and it was not there after the session. Codex asks the person to trust a project's hooks once (\`/hooks\`) and \`codex exec\` has no one to ask; ${arm.includes("untrusted") ? "this is the arm without the one-time `/hooks` trust, so Codex skipped them and the arm is the skill and the MCP server only" : "the arm passes `--dangerously-bypass-hook-trust`, the flag Codex documents for automation that vets its own hooks, so hooks that still left no baseline did not run even so"}.`
			);
	}
	return out;
}

export function renderReport(r: Report): string {
	const c = r.conditions;
	const ok = r.results.length;
	const meanWall = ok ? r.results.reduce((a, x) => a + x.wallMs.total, 0) / ok : 0;
	const cells = new Set(r.results.map((x) => `${x.task}|${armLabel(x.arm, x.variant)}|${x.model}`))
		.size;
	const full = cells * 5;
	const failed = r.results.filter((x) => x.status !== "ok");
	const library = r.results.flatMap((x) =>
		x.findings.filter((f) => f.owner === "library").map((f) => ({ x, f }))
	);
	const lines: string[] = [
		`# Skill evaluation: ${c.label}${c.variant ? ` ${c.variant}` : ""} (${c.date})`,
		"",
		"RED/GREEN evaluation of the `codeatlas-ui` skill and MCP (ADR 0004 §5): the same tasks with and without them, scored by `codeatlas-ui check` and `audit` after the run, never by the agent's own report.",
		"",
		"## Conditions",
		"",
		...conditions(r),
		"",
		"## Results per task, model and arm",
		"",
		"Findings are means ± SD over the runs that rendered; the score (0 to 100) covers every run, 0 for a screen that did not build or render. Recall and introduced are for review tasks only.",
		"",
		"| task | model | arm | n | render | build | errors | warns | score | recall | introduced | wall | cost |",
		"|---|---|---|---|---|---|---|---|---|---|---|---|---|",
		...r.cells.map(cellRow),
		"",
		"## Difference with − without (paired by repetition)",
		"",
		"Negative errors and warns are better; positive score and recall are better. W/T/L is the repetitions where `with` scored higher, equal, lower.",
		"",
		"| task | model | arm | pairs | score | errors | warns | recall | W/T/L |",
		"|---|---|---|---|---|---|---|---|---|",
		...r.pairs.map(pairRow),
		"",
		"## What the agents did",
		"",
		"From each CLI's event stream. The `without` arm has no skill and no MCP, so a skill read there is the agent finding nothing to read; `check` and `audit` are the agent's own runs of the CLI or the MCP tool.",
		"",
		...activityRows(r.results),
		"",
		"## Hooks",
		"",
		"What the hooks written by `init --agents` did, from the agent's own record: Claude Code's stream carries a `hook_response` event per hook; `codex exec --json` carries none, so for Codex only what reached the model is read, from its session record (findings fed back, Stop blocks), plus whether the SessionStart hook left its baseline file on disk.",
		"",
		...hookRows(r.results),
		"",
		"## Findings by rule (all runs)",
		"",
		...rulesTable(r.results),
		"",
		"## Runs that did not work",
		"",
		failed.length
			? failed
					.map(
						(x) =>
							`- \`${x.id}\` ${x.task} / ${armLabel(x.arm, x.variant)} / ${x.model} / rep ${x.rep}: ${x.status}${x.reason ? `, ${x.reason}` : ""}`
					)
					.join("\n")
			: "None.",
		"",
		"## Findings owned by the library (candidate issues)",
		"",
		libraryRows(library),
		"",
		"## Limits",
		"",
		`n is small: ${c.reps} repetition${c.reps === 1 ? "" : "s"} per cell, so a difference of a few points is inside the noise and nothing here claims the skill helps or hurts. The ADR gate asks for at least 2 models and 5 repetitions. This run took ${hours((meanWall * ok) / Math.max(1, c.concurrency))} of wall time at concurrency ${c.concurrency} (${ok} runs, ${Math.round(meanWall / 1000)} s each on average); the same matrix at 5 repetitions is ${full} runs, about ${hours((meanWall * full) / Math.max(1, c.concurrency))}.`,
		"",
		"The score is a convenience for the paired difference (`100 / (1 + (5 errors + warnings) / 20)`; a review is its recall times 100, discounted the same way by what it introduced); read the findings columns first. States covered are not scored. The `without` arm already has the AGENTS.md that `codeatlas-ui init --write` writes; the `with` arm adds the skill and the MCP server.",
	];
	return `${lines.join("\n")}\n`;
}
