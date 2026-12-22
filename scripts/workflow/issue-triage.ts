#!/usr/bin/env bun
/**
 * `bun run issue:triage`, before any batch: ensure the labels, then dump every open issue (body, comments, linked PRs,
 * commits on main naming it) to .cache/triage.md. Needs an authenticated `gh`.
 */
import { join } from "node:path";
import { $ } from "bun";
import { cli } from "../lib/cli.ts";
import { type Issue, linkedPrs } from "./issue-gh.ts";
import { mainCheckout } from "./issue-lib.ts";

cli({
	usage:
		"usage: bun run issue:triage   write every open issue, with comments, PRs and commits, to .cache/triage.md",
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

for (const [name, color, desc] of LABELS)
	await $`gh label create ${name} --color ${color} --description ${desc}`
		.cwd(ROOT)
		.quiet()
		.nothrow();
await $`git fetch -q origin main`.cwd(ROOT).quiet().nothrow();
// One record per commit: "<hash>\t<subject>\n<body>". A bare "(#n)" is usually the PR number,
// so only closing keywords and the landing convention "subject (#issue) (#pr)" count.
const log = (await $`git log origin/main --format=%h%x09%B%x1e -300`.cwd(ROOT).text())
	.split("\x1e")
	.map((c) => c.trim())
	.filter(Boolean);
const list: (Issue & {
	body: string;
	comments: { author: { login: string }; body: string }[];
})[] = JSON.parse(
	await $`gh issue list --state open --limit 200 --json number,title,state,labels,assignees,body,comments`
		.cwd(ROOT)
		.text()
);
let out = `# Open issues (${list.length})\n\nLabels: ${LABELS.map((l) => l[0]).join(", ")}\n`;
for (const is of list.sort((a, b) => a.number - b.number)) {
	const n = is.number;
	const ref = new RegExp(
		`\\b(close[sd]?|fix(es|ed)?|resolve[sd]?)\\s+#${n}\\b|\\(#${n}\\) \\(#\\d+\\)$`,
		"im"
	);
	const commits = log.filter((c) => ref.test(c)).map((c) => c.split("\n")[0]);
	const prs = (await linkedPrs(ROOT, String(is.number))).map((p) => `#${p.number} ${p.state}`);
	out += `\n---\n## #${is.number} ${is.title}\nlabels: ${is.labels.map((l) => l.name).join(", ") || "none"}`;
	out += `\nlinked PRs: ${prs.join(", ") || "none"}\ncommits on main: ${commits.join(" | ") || "none"}\n\n${is.body}\n`;
	for (const c of is.comments) out += `\n> @${c.author.login}: ${c.body.replace(/\n/g, "\n> ")}\n`;
}
const file = join(ROOT, ".cache", "triage.md");
await Bun.write(file, out);
console.log(`${list.length} open issues → ${file}`);
