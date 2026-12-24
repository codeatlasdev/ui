#!/usr/bin/env bun
/**
 * Open feature requests, for the "Not provided yet" section of llms.txt (#941): an agent looking for a piece the
 * library does not ship finds the issue to comment on instead of searching the whole catalog and rebuilding it.
 *
 *   bun scripts/release/not-provided.ts --write   refresh site/src/data/not-provided.json from GitHub (`gh`)
 *
 * The site build reads the committed file and never calls GitHub, so it stays offline and reproducible; the release
 * (`scripts/release/release.ts`) refreshes it, so each published llms.txt matches the issues open at that release.
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Not `import.meta.dir`: the site build imports this module too.
export const NOT_PROVIDED_FILE = fileURLToPath(
	new URL("../../site/src/data/not-provided.json", import.meta.url)
);

export interface Request {
	number: number;
	title: string;
}

/** Drops a commit-style prefix (`feat: `, `docs+feat: `). Oldest first, so a request keeps its place in the list as new ones are filed. */
export function toRequests(issues: { number: number; title: string }[]): Request[] {
	return issues
		.map(({ number, title }) => ({
			number,
			title: title.replace(/^[a-z+]+(\([^)]*\))?:\s*/, "").trim(),
		}))
		.sort((a, b) => a.number - b.number);
}

/**
 * The requests an app author cares about, those titled `Part: what`, split by whether the part ships already.
 * Titles that are plain sentences or epics are work on the library itself and stay out of llms.txt.
 */
export function groupRequests(requests: Request[], components: string[]) {
	const missing: Request[] = [];
	const additions: Request[] = [];
	for (const r of requests) {
		const part = /^([A-Z][A-Za-z]+)(?: [a-z]+){0,2}:/.exec(r.title)?.[1];
		if (!part || part === "Epic" || part === "Umbrella") continue;
		(components.some((name) => name.startsWith(part)) ? additions : missing).push(r);
	}
	return { missing, additions };
}

if (import.meta.main && process.argv.includes("--write")) {
	const r = spawnSync(
		"gh",
		[
			"issue",
			"list",
			"--label",
			"enhancement",
			"--state",
			"open",
			"--limit",
			"500",
			"--json",
			"number,title",
		],
		{ encoding: "utf8" }
	);
	if (r.status !== 0) throw new Error(`not-provided: gh issue list failed\n${r.stderr}`);
	const requests = toRequests(JSON.parse(r.stdout));
	writeFileSync(NOT_PROVIDED_FILE, `${JSON.stringify(requests, null, "\t")}\n`);
	console.log(`not-provided: ${requests.length} open requests`);
}
