# Skill evaluation (RED/GREEN)

ADR 0004 §5: every change to the `codeatlas-ui` skill, its playbooks or the MCP tools runs the same tasks **with and without** them, on at least 2 models and 5 repetitions, and is scored by what the detectors find, not by what the agent says. The harness lives in `scripts/skill-eval/` (repo tooling, not shipped). It is not part of `validate` or CI: a run spends agent time and tokens.

## Run it

```sh
cd packages/ui && bun run build          # the arms install the package from this build
bun scripts/skill-eval/cli.ts --label my-change --models claude:sonnet,codex --reps 5
bun scripts/skill-eval/cli.ts --compare docs/ax-eval/<old>.json docs/ax-eval/<new>.json
```

| Flag | Default | |
|---|---|---|
| `--label` | `run` | names `docs/ax-eval/<date>-<label>.{md,json}`; raw runs go to `.cache/skill-eval/<label>/` (git-ignored) |
| `--tasks` | all | ids from `scripts/skill-eval/tasks/*.json` |
| `--models` | `claude:sonnet,codex` | `claude:<model>`; `codex` is the model of your `~/.codex/config.toml`, `codex:<model>` picks one |
| `--arms` | `without,with` | |
| `--reps` | 2 | the gate needs 5 |
| `--budget` | no cap | at most n runs; the plan is rep-major, so a cut keeps whole pairs |
| `--concurrency` | 2 | a run waits while the 1-minute load is above `--max-load` (12) |
| `--timeout` | 20 | minutes of wall time per agent; a timeout is recorded, never dropped |
| `--variant` | | text for the report title, what this evaluation is a version of (`v0 (manual skill+MCP layer, before init --agents)`) |
| `--max-usd` | 6 | per-run spend cap passed to `claude` |
| `--overwrite` | | replace an existing `docs/ax-eval/<date>-<label>` report; without it the harness refuses, and the label `baseline` is only written with `--label baseline` given explicitly (a smoke or a trial never replaces a recorded evaluation) |
| `--dry-run`, `--report-only` | | print the plan; rebuild the report from the saved runs, counting their raw `check.json` and `audit.json` again (a change to how findings are counted applies to every saved run without an agent) |

A run that was saved is skipped when the command is repeated with the same `--label`, so an interrupted evaluation resumes. Two kinds of run are not results: a run whose agent never worked (an account usage limit, auth or rate limit error before any tool call; `agent-unavailable.json`, #1634) and a run the harness could not serve (the dev or the preview server did not start on 3 ports; `harness-failed.json`, #1649). Both are kept out of every table and of the gate, named in the report's conditions, and run again by the same command later; after 2 unavailable runs in a row the rest of that model's runs are skipped for this invocation.

The harness starts the app's dev server on a free port before the agent and stops it after, in both arms, and the agent is told its URL in the same words (`wrapPrompt`): headless, nobody approves the backgrounded server an agent starts itself, and without a page the skill's own audit has nothing to open (#1649).

## What one run is

1. A temp project under `$TMPDIR` (never inside a worktree): a SvelteKit 3 app, the library installed from a tarball of `packages/ui`, then `codeatlas-ui init --write`. Review tasks copy the seeded screen over `src/`.
2. `with` only: exactly what a user gets, `codeatlas-ui init --agents <claude|codex> --write` of the local build (`installAgentLayer` in `project.ts`): the skills, the hooks (SessionStart baseline, PostToolUse check, Stop gate), the MCP entry and the AGENTS.md block. The harness adds two things the package cannot know about a temp project: the MCP entry is pointed at the local build (`init` pins `npx @codeatlasdev/ui@<version>`, which is not published with these tools yet), and for Codex the project is marked trusted in the run's own `config.toml` so its `.codex/` loads. The skill under test is the one the package ships.
3. The agent runs headless with the brief (Portuguese on odd repetitions, English on even, the same in both arms) and the realistic data. Claude: `-p --permission-mode acceptEdits --permission-prompts none`, its shell in Claude Code's OS sandbox (auto-allowed, no unsandboxed retry: writes in the project, the temp directory and bun's cache, network to the npm registry and local ports; `claudeSandbox` in `agents.ts`), `--setting-sources project --strict-mcp-config --include-hook-events`, so the project's hooks, skills and MCP load and nothing of the user's does. Codex: `exec -s workspace-write` with its own `HOME` and `CODEX_HOME` that hold only the model and the trust of the project; your login is linked in, never copied or printed. No permission or sandbox bypass is ever passed; the one flag with `dangerously` in its name is Codex's hook trust, in the `with` arm only (below). The environment is scrubbed to `PATH`, `HOME`, `TMPDIR` and the locale.
4. After the agent: `bun run build`; `vite preview` on a free port; `codeatlas-ui check --format json` on the changed and seeded `.svelte` files; `codeatlas-ui audit <url> <routes> --format json` (360, 390, 768, 1280 px, light and dark, plus the 320 reflow). A run that does not build or does not render scores 0 and is reported with its reason.
5. Saved: the generated `src/`, the check and audit JSON and a summarized, scrubbed transcript (tool calls and the closing message). The temp project and `CODEX_HOME` are deleted.

## What is measured

| Per run | |
|---|---|
| build ok, render ok | every audited route rendered |
| errors, warns | distinct findings after the run: an audit finding is counted once per rule, route and element across widths and schemes, a static one once per line |
| by rule | which rule each arm trips |
| answer key (review tasks) | **recall**: seeded defects with no finding left; **introduced**: findings the seeded screen did not have, counted per rule and file or route so a rewritten screen does not make its own old findings new |
| activity | skill read, MCP calls, whether the agent ran `check` and `audit` itself |
| hooks (`with`) | hook runs by moment, Stop blocks, Stop hooks that let the agent go with findings, findings fed back to the model. Claude: from the `hook_response` events of its stream. Codex: `exec --json` has no hook events, so what reached the model is read from its session record and the SessionStart hook is told by the baseline file it leaves (`.codeatlas/check-baseline.json`); the report says when the hooks did not run |
| time, tokens, cost | what the CLI reports (`claude` gives cost; `codex` gives tokens) |
| `owner: library` | findings the audit attributes to the library: candidate issues, listed in the report |

The **score** (0 to 100) exists only to take a paired difference: a build is `100 / (1 + (5 × errors + warnings) / 20)` (an error weighs five warnings, and there is no floor that would hide 23 errors from 69); a review is recall × 100 discounted the same way by what it introduced; 0 when the screen did not render. Read the findings first.

Tasks are data (`scripts/skill-eval/tasks/*.json`): the brief as a user writes it in both languages, the realistic data (including a long name and a failed payment), the states that must exist (reported as found or not in the source, not scored), the routes to audit. A review task points at a `seeds/<name>/` tree and carries the answer key: for each planted defect, the rule that must report it and the file or route. The harness refuses to start when a key lists a defect that no detector reports on the untouched seed.

The audit runs with its tap check, so `focus-after-tap` is measured like every other rule. The v0 baseline ran with `--no-tap`, because before #1620 a button that navigates destroyed the page context and the audit reported a page that renders as not rendered; compare its tap findings with that in mind.

## Read the gate

`--compare old.json new.json` compares the `with` arm of two reports cell by cell (task × model) and prints `BETTER`, `SAME` or `WORSE`; the exit code is 2 for `WORSE`. A cell is worse when its render rate drops, when its recall drops by 0.2 or more, or when its mean score drops by 10 or more and by more than the standard error of the two samples. `gate: pass` additionally needs 2 models and 5 repetitions in every compared cell; below that the gate is `inconclusive`: a smaller run can show a regression, never clear a change.

A skill change lands when `--compare` of the baseline against the run with the change is not `WORSE` and the report is attached to the PR. The `without` arm does not enter the verdict; it is the reference that shows what the model does alone. Baselines are committed here; the one to compare against is the latest of the same tasks.

## Limits

- n is small. A full evaluation of the 7 tasks, 2 models, 2 arms and 5 repetitions is 140 runs; at the measured time per run (see the latest report) that is about 2.6 hours at concurrency 2.
- Two agents and two models answer one question, not every agent. Single-model effects appear in the per-model rows.
- The detectors decide what a defect is, so a skill that teaches the detectors' vocabulary can score well without making a better screen: taste is not measured (ADR 0004 §2, DesignPref α = 0.25).
- The `without` arm has the `AGENTS.md` that `init --write` writes; the `with` arm adds what `init --agents` writes.
- **Codex `with` has two named variants, always reported apart** (separate rows in every table, a `variant` field in the JSON, and `--compare` keys them apart): `with (hooks trusted)` is the state after the one-time `/hooks` trust that `init --agents codex` asks for, simulated with `--dangerously-bypass-hook-trust` (the flag Codex documents for automation that already vets its hooks: the harness generated them itself), because Codex has no non-interactive trust command (trust is `[hooks.state."<file>:<event>:<group>:<handler>"] trusted_hash` in `config.toml`, and the hash is undocumented); `with (hooks untrusted)` is no flag, what a user who skipped `/hooks` gets. The flag is passed in the trusted variant only; the sandbox stays `workspace-write`, never the sandbox bypass. Measured, 2026-12-01, same task and model: untrusted, Codex silently skipped the hooks (no baseline file, no hook message in the session), so `with (hooks untrusted)` is the skill and the MCP server only. Claude has one `with`: its project hooks load with `--setting-sources project`, with no trust gate. Codex `with` therefore doubles the runs of that arm.
- Codex runs with the sandbox of `workspace-write`; whatever that sandbox forbids (a headless Chromium, say) it forbids to the agent, in both arms.
