#!/usr/bin/env bun
/**
 * Every dependency of the monorepo against npm `latest`, and what stops the ones that are behind.
 *
 *   bun run deps            the ones behind: ready, aging (younger than bunfig's minimumReleaseAge) or held (holds.ts)
 *   bun run deps --json     every row, for an agent
 *   bun run deps --write    bump the ready ones in every package.json and install
 *
 * `bun outdated` leaves out a version the release-age guard blocks, so a package reads as current when it is not.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { die, run } from "../lib/proc.ts";
import { ageMs, bump, type Pin, pinsOf, type Registry, rowOf, table } from "./plan.ts";

const ROOT = join(import.meta.dir, "../..");
const FILES = ["package.json", "packages/ui/package.json", "site/package.json"];
const FLAGS = ["--json", "--write"];

const flags = process.argv.slice(2);
const unknown = flags.find((f) => !FLAGS.includes(f));
if (unknown) die(`deps: unknown option "${unknown}" (${FLAGS.join(", ")})`);

const read = (f: string) => readFileSync(join(ROOT, f), "utf8");
const byName = Map.groupBy(
	FILES.flatMap((f) => pinsOf(f, JSON.parse(read(f)))),
	(p) => p.name
);
const { install } = Bun.TOML.parse(read("bunfig.toml")) as {
	install?: { minimumReleaseAge?: unknown };
};
const minAge = ageMs(install?.minimumReleaseAge);

async function registry(name: string): Promise<Registry> {
	const res = await fetch(`https://registry.npmjs.org/${name.replace("/", "%2f")}`);
	if (!res.ok) throw new Error(`npm answered ${res.status} for ${name}`);
	const body = (await res.json()) as {
		"dist-tags": { latest: string };
		time: Record<string, string>;
	};
	return { latest: body["dist-tags"].latest, time: body.time };
}

const now = Date.now();
const rows = await Promise.all(
	[...byName].map(async ([name, pins]: [string, Pin[]]) =>
		rowOf(pins, await registry(name), now, minAge)
	)
).catch((e: Error) => die(`deps: ${e.message}. Check the network and run it again.`));

console.log(flags.includes("--json") ? JSON.stringify(rows, null, "\t") : table(rows));

if (flags.includes("--write")) {
	if (!rows.some((r) => r.status === "ready")) process.exit(0);
	for (const f of FILES) writeFileSync(join(ROOT, f), bump(f, read(f), rows));
	run("bun", ["install"], { cwd: ROOT, inherit: true });
	console.error("deps: bumped. Next: bun run validate");
}
