#!/usr/bin/env bun
/**
 * `bun run issue:triage`, before any batch: ensure the labels, then dump every open issue (body, comments, linked PRs,
 * commits on main naming it) to .cache/triage.md. Needs an authenticated `gh`.
 */
import { join } from "node:path";
import { $ } from "bun";
import { cli } from "../lib/cli.ts";
import { mainCheckout, REPO_OWNER } from "./issue-lib.ts";
import { fetchOpenIssues, type Page, QUERY, renderTriage } from "./triage-report.ts";

const { flags } = cli({
	usage: `usage: bun run issue:triage             write every open issue, with comments, PRs and commits, to .cache/triage.md
       bun run issue:triage --dry-run   read only: no label, no file
       bun run issue:triage --json      { issues, file } on stdout`,
	options: { "dry-run": { type: "boolean" }, json: { type: "boolean" } },
});

const ROOT = mainCheckout(process.cwd());

/** Label taxonomy: one type + one or more areas per issue. Created idempotently. */
const LABELS: [string, string, string][] = [
	["area:cli", "C5DEF5", "init / migrate / bin"],
	["area:vite", "C5DEF5", "Vite/Kit/Astro plugins, ogCard, brand"],
	["area:theme", "C5DEF5", "tokens, presets, CSS, materials"],
	["area:components", "C5DEF5", "Svelte components and primitives"],
	["area:a11y", "C5DEF5", "landmarks, headings, focus, axe"],
	["area:forms", "C5DEF5", "forms subpath, masks, money"],
	["area:docs", "C5DEF5", "site, guides, skills, generated references"],
	["area:tests", "C5DEF5", "test infra, flakes, CI"],
	["blocked", "B60205", "waits on another issue (see 'Blocked by')"],
	["ai-report", "5319E7", "filed by an AI agent through report_issue"],
];

if (!flags["dry-run"])
	await Promise.all(
		LABELS.map(([name, color, desc]) =>
			$`gh label create ${name} --color ${color} --description ${desc}`.cwd(ROOT).quiet().nothrow()
		)
	);
const page = async (after?: string): Promise<Page> => {
	const vars = ["-f", `owner=${REPO_OWNER}`, "-f", "repo=ui", "-f", `query=${QUERY}`];
	if (after) vars.push("-f", `after=${after}`);
	return (await $`gh api graphql ${vars}`.cwd(ROOT).json()).data.repository.issues;
};
const [list] = await Promise.all([
	fetchOpenIssues(page),
	$`git fetch -q origin main`.cwd(ROOT).quiet().nothrow(),
]);
// One record per commit: "<hash>\t<subject>\n<body>".
const log = (await $`git log origin/main --format=%h%x09%B%x1e -300`.cwd(ROOT).text())
	.split("\x1e")
	.map((c) => c.trim())
	.filter(Boolean);
const file = join(ROOT, ".cache", "triage.md");
const out = renderTriage(
	list,
	log,
	LABELS.map((l) => l[0])
);
if (!flags["dry-run"]) await Bun.write(file, out);
console.log(
	flags.json
		? JSON.stringify({ issues: list.length, file: flags["dry-run"] ? null : file })
		: `${list.length} open issues → ${flags["dry-run"] ? "(dry run, nothing written)" : file}`
);
