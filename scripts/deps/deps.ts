#!/usr/bin/env bun
/**
 * Every dependency of the monorepo against npm `latest`, and what stops the ones that are behind.
 *
 * `bun outdated` leaves out a version the release-age guard blocks, so a package reads as current when it is not.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cli } from "../lib/cli.ts";
import { die, run } from "../lib/proc.ts";
import { ageMs, bump, type Pin, pinsOf, type Registry, rowOf, table } from "./plan.ts";

const ROOT = join(import.meta.dir, "../..");
const FILES = ["package.json", "packages/ui/package.json", "site/package.json"];

const { flags } = cli({
	usage: `usage: bun run deps            the ones behind npm: ready, aging (younger than bunfig's minimumReleaseAge) or held (holds.ts)
       bun run deps --json     every dependency, as JSON rows
       bun run deps --write    bump the ready ones in every package.json and install
       bun run deps --write --no-wait   the aging ones too: skips the supply-chain wait, the owner's call`,
	options: {
		json: { type: "boolean" },
		write: { type: "boolean" },
		"no-wait": { type: "boolean" },
	},
});

const read = (f: string) => readFileSync(join(ROOT, f), "utf8");
const byName = Map.groupBy(
	FILES.flatMap((f) => pinsOf(f, JSON.parse(read(f)))),
	(p) => p.name
);
const { install } = Bun.TOML.parse(read("bunfig.toml")) as {
	install?: { minimumReleaseAge?: unknown };
};
const noWait = flags["no-wait"] ?? false;
const minAge = noWait ? 0 : ageMs(install?.minimumReleaseAge);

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

console.log(flags.json ? JSON.stringify(rows, null, "\t") : table(rows));

if (flags.write) {
	if (!rows.some((r) => r.status === "ready")) process.exit(0);
	for (const f of FILES) writeFileSync(join(ROOT, f), bump(f, read(f), rows));
	const age = noWait ? ["--minimum-release-age=0"] : [];
	run("bun", ["install", ...age], { cwd: ROOT, inherit: true });
	console.error("deps: bumped. Next: bun run validate");
}
