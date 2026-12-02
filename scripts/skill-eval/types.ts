// Shapes shared by the skill evaluation harness (#1587, ADR 0004 §5). Plain data: every file in this folder
// reads and writes these, and `docs/ax-eval/<date>-<label>.json` is a `Report`.

export type Arm = "without" | "with";
export type Severity = "error" | "warn";
export type TaskKind = "build" | "review";

/** One planted defect of a review task: what a detector must report on the seeded screen, and where. */
export interface Defect {
	id: string;
	/** Rule id (`literal-color`, `tight-stack`, ...) that reports it. */
	rule: string;
	description: string;
	/** Only findings of this file (path suffix) match. Static findings carry a file. */
	file?: string;
	/** Only findings of this route match. Rendered findings carry a route. */
	route?: string;
	/** Only findings whose `measured` text contains this match: tells two defects of one rule apart. */
	contains?: string;
}

export interface Task {
	id: string;
	kind: TaskKind;
	/** The kind of screen: list, record, form, dashboard, settings. */
	screen: string;
	/** The request as a user would write it, per language. */
	brief: { pt: string; en: string };
	/** The realistic data the screen shows (given to the agent inside the brief; kept here for the report). */
	data: string;
	/** States the screen must have (`empty`, `loading`, `error`, `long`, `success`): reported as covered or not. */
	states: string[];
	/** Routes `codeatlas-ui audit` visits. */
	routes: string[];
	/** Review tasks: the directory under `tasks/seeds/` copied over `src/` before the run. */
	seed?: string;
	answerKey?: Defect[];
}

/** One finding of `codeatlas-ui check` or `audit`, reduced to what the scores need. */
export interface Finding {
	rule: string;
	severity: Severity;
	source: "check" | "audit";
	/** The route (audit) or the project-relative file (check). */
	where: string;
	line?: number;
	selector?: string;
	measured: string;
	owner?: "app" | "library" | "unknown";
	viewport?: number;
	scheme?: string;
}

export interface ReviewScore {
	total: number;
	fixed: string[];
	remaining: string[];
	/** Findings the seeded screen did not have before the run (distinct, by rule and place). */
	introduced: Finding[];
	introducedErrors: number;
	introducedWarns: number;
	/** `fixed / total`, 0..1. */
	recall: number;
}

export interface Usage {
	inputTokens?: number;
	outputTokens?: number;
	cachedTokens?: number;
	costUsd?: number;
}

/** What the agent did, read from its event stream: whether it used the skill, the MCP tools and the checkers. */
/** What the hooks of `init --agents` did in one run, from the agent's own record of it. */
export interface HookActivity {
	sessionStart: number;
	postToolUse: number;
	stop: number;
	/** Stop hooks that sent the agent back to fix findings. */
	stopBlocks: number;
	/** Stop hooks that let the agent go with findings left. */
	released: number;
	/** Findings the hooks put in front of the model. */
	fedBack: number;
	/** `stream`: hook events of the CLI; `rollout`: the model's own session record (codex exec emits no hook events). */
	source: "stream" | "rollout";
	/** `.codeatlas/check-baseline.json` exists after the run: the SessionStart hook ran (what the disk shows for either agent). */
	baselineWritten?: boolean;
}

export interface Activity {
	toolCalls: number;
	skills: string[];
	mcpCalls: number;
	ranCheck: boolean;
	ranAudit: boolean;
	denied: number;
	/** What was denied, `Tool: command or path`, clipped (#1644); absent in runs recorded before. */
	deniedTools?: string[];
	/** Absent in runs recorded before `init --agents` (the v0 baseline). */
	hooks?: HookActivity;
}

export type RunStatus =
	| "ok"
	| "agent-failed"
	| "timeout"
	| "build-failed"
	| "render-failed"
	| "setup-failed"
	/** The agent never worked (quota, auth, rate limit): never a result, never in an aggregate (#1634). */
	| "agent-unavailable"
	/** The harness could not serve the app (dev or preview server did not start on 3 ports): not a result (#1649). */
	| "harness-failed";

export interface RunResult {
	id: string;
	task: string;
	kind: TaskKind;
	arm: Arm;
	/**
	 * Codex `with` only: `hooks trusted` (`--dangerously-bypass-hook-trust`, standing in for the one-time `/hooks`
	 * trust `init --agents codex` asks for) or `hooks untrusted` (no flag: skill and MCP only, hooks skipped).
	 * Absent for every other run; the two are never merged.
	 */
	variant?: string;
	/** `claude:sonnet`, `codex:gpt-5.6-luna`. */
	model: string;
	rep: number;
	lang: "pt" | "en";
	status: RunStatus;
	/** Why a run is not `ok`, in one line. */
	reason?: string;
	built: boolean;
	/** Every audited route rendered. A run that did not build did not render. */
	rendered: boolean;
	/** Distinct findings after the run (check on the changed files, audit on the routes). Empty when not rendered. */
	findings: Finding[];
	errors: number;
	warns: number;
	review?: ReviewScore;
	/** Required states found in the source (heuristic, informational). */
	statesCovered?: { required: number; found: string[] };
	score: number;
	wallMs: { agent: number; build: number; audit: number; total: number };
	usage: Usage;
	activity: Activity;
	/** Summarized transcript: tool calls and the closing message, scrubbed. */
	transcript: string[];
}

export interface Conditions {
	date: string;
	label: string;
	/** What this evaluation is a version of, shown in the report title: `v0 (manual skill+MCP layer, ...)`. */
	variant?: string;
	commit: string;
	cliVersions: Record<string, string>;
	models: string[];
	arms: Arm[];
	tasks: string[];
	reps: number;
	langs: string[];
	/** How the `with` arm was set up, e.g. `codeatlas-ui init --agents <agent> --write` of the local build. */
	agentLayer?: string;
	/** Evaluations before `init --agents` recorded the manual copy of the skill here. */
	skillDir?: string;
	concurrency: number;
	timeoutMs: number;
	machine: string;
	notes: string[];
}

export interface Stat {
	mean: number;
	/** Sample SD; null for fewer than 2 values. */
	sd: number | null;
}

export interface Cell {
	task: string;
	arm: Arm;
	variant?: string;
	model: string;
	n: number;
	buildRate: number;
	renderRate: number;
	/** Over the runs that rendered; null when none did. */
	errors: Stat | null;
	warns: Stat | null;
	score: Stat;
	recall: Stat | null;
	introduced: Stat | null;
	wallMs: number;
	costUsd: number | null;
	/** Rendered runs. */
	nRendered: number;
}

export interface Pair {
	task: string;
	model: string;
	/** Of the `with` runs in the pair. */
	variant?: string;
	/** Reps present in both arms. */
	n: number;
	/** with − without. */
	score: Stat;
	errors: Stat | null;
	warns: Stat | null;
	recall: Stat | null;
	/** Pairs where `with` scored higher, equal, lower. */
	wins: number;
	ties: number;
	losses: number;
}

export interface Report {
	version: 1;
	conditions: Conditions;
	results: RunResult[];
	cells: Cell[];
	pairs: Pair[];
}
