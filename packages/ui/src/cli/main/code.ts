// Commands that read or rewrite the app's source: lint, check, migrate, migrate-react, workarounds.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { PartsData } from "../../lib/testing/parts.ts";
import { check as runCheck } from "../check/command.ts";
import { loadCatalog } from "../check/load-catalog.ts";
import { spillTo } from "../check/spill.ts";
import { migrateReact } from "../migrate-react.ts";
import { migrateSources } from "../migrate-scan.ts";
import { migrate as runMigrate } from "../migrate.ts";
import { isHiddenOrVendor, walkFiles } from "../paths.ts";
import { type GuardConfig, loadGuardConfig, offNote } from "../ui-guard-config.ts";
import { runGuard } from "../ui-guard-run.ts";
import { GUARD_RULES, type GuardRule } from "../ui-guard.ts";
import { runWorkarounds } from "../workarounds.ts";
import type { Command } from "./argv.ts";
import { pathsOf } from "./paths-arg.ts";
import { readStdin } from "./stdin.ts";

const SOURCE = /\.(svelte|ts|js|astro|mdx|css)$/;
const collect = (path: string, pattern = SOURCE) =>
	walkFiles(path, { skip: isHiddenOrVendor, test: (name) => pattern.test(name) });
const fail = (text: string, code = 1) => {
	process.stderr.write(`${text}\n`);
	return code;
};

// Widening to string[] is safe: it only lets `includes` take any string.
const GUARD_NAMES: readonly string[] = GUARD_RULES;
const isGuardRule = (r: string): r is GuardRule => GUARD_NAMES.includes(r);

const lint: Command = (a) => {
	let config: GuardConfig;
	try {
		config = loadGuardConfig(resolve("ui-guard.config.json"), a.flag("profile"));
	} catch (e) {
		return fail(e instanceof Error ? e.message : String(e), 2);
	}
	const pick = a.flag("rules");
	if (a.has("rules") && !pick) {
		console.log(
			a.has("json")
				? JSON.stringify({ rules: GUARD_RULES })
				: `rules: ${GUARD_RULES.join(", ")}\nchoose with --rules hex,px,breakpoint`
		);
		return 0;
	}
	const picked = pick?.split(",").map((r) => r.trim());
	const unknown = picked?.filter((r) => !isGuardRule(r));
	if (unknown?.length)
		return fail(`unknown rule: ${unknown.join(", ")} (rules: ${GUARD_RULES.join(", ")})`, 2);
	const paths = pathsOf(a);
	if (!paths) return 2;
	const json = a.has("json");
	if (config.off.length && !json) console.log(offNote(config));
	return runGuard(paths, {
		...config,
		json,
		rules: picked?.filter(isGuardRule),
	});
};

const check: Command = (a, { dist }) => {
	const cwd = resolve(a.flag("dir") ?? process.cwd());
	return runCheck(
		{
			targets: a.args,
			changed: a.has("changed"),
			format: a.has("json") ? "json" : a.flag("format"),
			emit: a.flag("emit"),
			baseline: a.has("baseline"),
			profile: a.flag("profile"),
		},
		{
			cwd,
			catalog: () => loadCatalog(dist),
			out: (t) => process.stdout.write(`${t}\n`),
			err: (t) => process.stderr.write(`${t}\n`),
			readStdin,
			spill: spillTo(cwd),
		}
	);
};

const migrate: Command = (a) => {
	const paths = pathsOf(a);
	if (!paths) return 1;
	const files = paths.flatMap((t) => migrateSources(resolve(t)));
	const majors: Record<"from" | "to", number | undefined> = { from: undefined, to: undefined };
	for (const name of ["from", "to"] as const) {
		const v = a.flag(name);
		if (v === undefined) continue;
		if (!/^\d+$/.test(v))
			return fail(`migrate: --${name} must be a major version number, got "${v}"`);
		majors[name] = Number(v);
	}
	const report = a.has("json") ? "json" : a.flag("report");
	if (report !== undefined && report !== "json" && report !== "md")
		return fail(`migrate: --report must be json or md, got "${report}"`);
	const ack = a
		.flag("ack")
		?.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	const ok = runMigrate(files, {
		write: a.has("write"),
		strict: a.has("strict"),
		ack,
		cwd: process.cwd(),
		report,
		...majors,
	});
	return ok ? 0 : 1;
};

const migrateReactCmd: Command = (a) => {
	const paths = pathsOf(a);
	if (!paths) return 1;
	const files = paths.flatMap((t) => collect(resolve(t), /\.(svelte|tsx|jsx)$/));
	return migrateReact(files, { write: a.has("write"), json: a.has("json") }) ? 0 : 1;
};

const workarounds: Command = (a, { dist }) => {
	const paths = pathsOf(a);
	if (!paths) return 1;
	const partsFile = join(dist, "parts.json");
	const parts: PartsData | undefined = existsSync(partsFile)
		? JSON.parse(readFileSync(partsFile, "utf8"))
		: undefined;
	const releasesFile = join(dist, "releases.json");
	return runWorkarounds(paths, {
		parts,
		releases: existsSync(releasesFile) ? JSON.parse(readFileSync(releasesFile, "utf8")) : undefined,
		closedIn: a.flag("closed-in"),
		strict: a.has("strict"),
		pendingOnly: a.has("pending"),
		json: a.has("json"),
	});
};

export const CODE_COMMANDS = {
	lint,
	check,
	migrate,
	"migrate-react": migrateReactCmd,
	workarounds,
} satisfies Record<string, Command>;
