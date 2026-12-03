#!/usr/bin/env bun
/**
 * Writes `site/src/data/changelog-issues/<version>.json`: every issue closed as completed between the previous
 * release tag and `--until` (default now), with its kind and group, read from GitHub with `gh`. It is the "every
 * issue closed" list and the weekly chart of a release page, so none of it is typed by hand.
 *
 *   bun scripts/changelog-issues.ts <version> [--until YYYY-MM-DD]
 *
 * The range starts at the commit time of the previous tag (`@codeatlasdev/ui@<prev>`). Issues closed as not planned
 * or as duplicates are left out: they are not work the release carries. Re-running it overwrites the file.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
	groupOfIssue,
	type IssueKind,
	type ReleaseIssues,
} from "../site/src/lib/changelog/issues.ts";
import { previousTag } from "./changelog-data.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "site/src/data/changelog-issues");

const run = (cmd: string, ...args: string[]) =>
	execFileSync(cmd, args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

interface GhIssue {
	number: number;
	title: string;
	closedAt: string;
	stateReason: string;
	labels: { name: string }[];
}

const kindOf = (labels: string[]): IssueKind =>
	labels.includes("bug")
		? "bug"
		: labels.includes("documentation") && !labels.includes("enhancement")
			? "docs"
			: "feature";

if (import.meta.main) {
	const args = process.argv.slice(2);
	const version = args[0];
	if (!version || version.startsWith("--")) {
		console.error("usage: changelog-issues.ts <version> [--until YYYY-MM-DD]");
		process.exit(2);
	}
	const i = args.indexOf("--until");
	const until = i >= 0 ? (args[i + 1] as string) : new Date().toISOString().slice(0, 10);
	const tags = run("git", "tag", "--list", "@codeatlasdev/ui@*").split("\n").filter(Boolean);
	const from = previousTag(version, tags);
	if (!from) {
		console.error(`changelog-issues: no earlier tag than ${version}`);
		process.exit(2);
	}
	const since = new Date(run("git", "log", "-1", "--format=%cI", from).trim());
	const raw = JSON.parse(
		run(
			"gh",
			"issue",
			"list",
			"--state",
			"closed",
			"--limit",
			"2000",
			"--search",
			`closed:${since.toISOString().slice(0, 10)}..${until}`,
			"--json",
			"number,title,closedAt,stateReason,labels"
		)
	) as GhIssue[];
	const issues = raw
		.filter((x) => x.stateReason === "COMPLETED" && new Date(x.closedAt) >= since)
		.map((x) => {
			const labels = x.labels.map((l) => l.name);
			return {
				n: x.number,
				title: x.title.trim(),
				kind: kindOf(labels),
				group: groupOfIssue(labels),
				closed: x.closedAt.slice(0, 10),
			};
		})
		.sort((a, b) => a.n - b.n);
	const data: ReleaseIssues = { version, from, since: since.toISOString(), until, issues };
	mkdirSync(OUT, { recursive: true });
	const file = join(OUT, `${version}.json`);
	writeFileSync(file, `${JSON.stringify(data, null, "\t")}\n`);
	console.log(`changelog-issues: ${issues.length} issues closed since ${from} -> ${file}`);
}
