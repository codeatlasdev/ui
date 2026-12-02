import type {
	Arm,
	Conditions,
	Finding,
	Report,
	ReviewScore,
	RunResult,
} from "../../../scripts/skill-eval/types.ts";

export const finding = (over: Partial<Finding> = {}): Finding => ({
	rule: "literal-color",
	severity: "error",
	source: "check",
	where: "src/routes/+page.svelte",
	line: 10,
	measured: "#e5484d",
	...over,
});

let seq = 0;
export const run = (over: Partial<RunResult> = {}): RunResult => {
	seq += 1;
	const findings = over.findings ?? [];
	return {
		id: `r${seq}`,
		task: "build-list",
		kind: "build",
		arm: "without",
		model: "claude:sonnet",
		rep: 1,
		lang: "en",
		status: "ok",
		built: true,
		rendered: true,
		findings,
		errors: findings.filter((f) => f.severity === "error").length,
		warns: findings.filter((f) => f.severity === "warn").length,
		score: 100,
		wallMs: { agent: 1000, build: 100, audit: 100, total: 1200 },
		usage: {},
		activity: {
			toolCalls: 0,
			skills: [],
			mcpCalls: 0,
			ranCheck: false,
			ranAudit: false,
			denied: 0,
		},
		transcript: [],
		...over,
	};
};

export const review = (over: Partial<ReviewScore> = {}): ReviewScore => ({
	total: 4,
	fixed: [],
	remaining: [],
	introduced: [],
	introducedErrors: 0,
	introducedWarns: 0,
	recall: 0,
	...over,
});

export const conditions = (over: Partial<Conditions> = {}): Conditions => ({
	date: "2026-12-01",
	label: "baseline",
	commit: "abc1234",
	cliVersions: { claude: "2.1.332", codex: "0.172.0" },
	models: ["claude:sonnet", "codex:gpt-5.6-luna"],
	arms: ["without", "with"] as Arm[],
	tasks: ["build-list"],
	reps: 2,
	langs: ["pt", "en"],
	skillDir: ".agents/skills/codeatlas-ui",
	concurrency: 2,
	timeoutMs: 1_200_000,
	machine: "darwin arm64",
	notes: [],
	...over,
});

export const reportOf = (results: RunResult[], over: Partial<Conditions> = {}): Report => ({
	version: 1,
	conditions: conditions(over),
	results,
	cells: [],
	pairs: [],
});
