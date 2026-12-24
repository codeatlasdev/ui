// `codeatlas-ui migrate`.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { behaviourBetween, behaviourText, parseVersion, placesOf } from "../behaviour-changes.ts";
import { installedVersion } from "../issue-fixes.ts";
import { migrateSources } from "../migrate-scan.ts";
import { migrate as runMigrate } from "../migrate.ts";
import { loadMigrations, minorBehaviour } from "../migrations.ts";
import type { Command } from "./argv.ts";
import { pathsOf } from "./paths-arg.ts";

const fail = (text: string) => {
	process.stderr.write(`${text}\n`);
	return 1;
};

/** What bare `migrate` answers, with the command for the version this project has. */
function needsFrom(installed: string | undefined): string {
	const major = installed ? Number(installed.split(".")[0]) : undefined;
	const example =
		major && major > 1
			? `This project has ${installed}: code already written for ${major} is \`codeatlas-ui migrate --from ${major} src\`, code still on ${major - 1} is \`codeatlas-ui migrate --from ${major - 1} --to ${major} src\`.`
			: "For example: `codeatlas-ui migrate --from 4 --to 5 src`.";
	return `migrate: pass --from <version>, the version your code was written for. ${example}`;
}

export const migrate: Command = (a, { dist }) => {
	const paths = pathsOf(a);
	if (!paths) return 1;
	const releasesFile = join(dist, "releases.json");
	const releases = existsSync(releasesFile)
		? JSON.parse(readFileSync(releasesFile, "utf8"))
		: undefined;
	const files = paths.flatMap((t) => migrateSources(resolve(t)));
	const versions = { from: a.flag("from"), to: a.flag("to") };
	for (const name of ["from", "to"] as const) {
		const v = versions[name];
		if (v !== undefined && !parseVersion(v))
			return fail(`migrate: --${name} must be a version such as 4, 5.0 or 5.2.0, got "${v}"`);
	}
	// Without it every codemod would run, and the px-to-step rewrite of 3.0.0 divides the numeric gaps of code
	// written since by 4 (#2833). The installed version is no answer: it says what the app moves to, not what it was.
	if (versions.from === undefined) return fail(needsFrom(installedVersion(process.cwd())));
	const report = a.has("json") ? "json" : a.flag("report");
	if (report !== undefined && report !== "json" && report !== "md")
		return fail(`migrate: --report must be json or md, got "${report}"`);
	const ack = a
		.flag("ack")
		?.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	const minors = minorBehaviour(loadMigrations(), releases?.versions[0], releases?.behaviour);
	const to = versions.to ?? minors.newest;
	const changes = behaviourBetween(minors.behaviour, { from: versions.from, to: versions.to });
	const ok = runMigrate(files, {
		write: a.has("write"),
		strict: a.has("strict"),
		ack,
		cwd: process.cwd(),
		report,
		from: parseVersion(versions.from)?.[0],
		to: versions.to === undefined ? undefined : parseVersion(versions.to)?.[0],
		behaviour: behaviourText(
			changes,
			{ from: versions.from, to },
			placesOf(changes, files, process.cwd())
		),
	});
	return ok ? 0 : 1;
};
