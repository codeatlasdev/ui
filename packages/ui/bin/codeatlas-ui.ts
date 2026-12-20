#!/usr/bin/env node
/**
 * codeatlas-ui: project setup and migration.
 *
 *   bunx @codeatlasdev/ui init [--write] [--dir <path>] [--with lint,e2e,pwa] [--agents claude,codex,omp,cursor,gemini,copilot,opencode|auto]
 *   bunx @codeatlasdev/ui lint [paths...]
 *   bunx @codeatlasdev/ui check [files...] [--changed] [--baseline] [--format text|json|agent] [--emit claude|codex|cursor|gemini|copilot|omp] [--dir <path>]
 *   bunx @codeatlasdev/ui migrate [--from <major> --to <major>] [--report json|md] [--write] [--strict] [paths...]
 *   bunx @codeatlasdev/ui migrate-react [--write] [paths...]
 *   bunx @codeatlasdev/ui doctor [--fix] [--dir <path>] [--agents]
 *   bunx @codeatlasdev/ui compare <urlA> <urlB> [--selector <css,...>] [--viewport 390,1280] [--props <list>] [--tolerance <px>]
 *   bunx @codeatlasdev/ui tokens import <css|json> [--map <json>] [--out <file>] [--force] [--strict]
 *   bunx @codeatlasdev/ui tokens export --format dart [--theme <file>] [--brand <file>] [--out <file>] [--check]
 *   bunx @codeatlasdev/ui brand [--theme <file>] [--mark <svg>] [--out <dir>] ...
 *   bunx @codeatlasdev/ui theme check [--theme <file>] [--dir <path>]
 *   bunx @codeatlasdev/ui workarounds [--strict] [--pending] [paths...]
 *   bunx @codeatlasdev/ui pick [ids...] [--url <gallery>] [--timeout <seconds>]
 *   bunx @codeatlasdev/ui audit <url> [routes...] [--viewports 360,390,768,1280] [--schemes light,dark] [--format text|json|sarif] [--baseline <file>] [--out <dir>]
 *
 * `init` is a dry run unless `--write` is passed: it reports the files it would create and prints a
 * unified diff of the change it proposes to existing ones. Files that already exist are never
 * overwritten wholesale.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runAgentsDoctor } from "../src/cli/agents/doctor.ts";
import { loadCatalog } from "../src/cli/check/catalog.ts";
import { check, spillTo } from "../src/cli/check/command.ts";
import { runCompare } from "../src/cli/compare.ts";
import { runDoctor } from "../src/cli/doctor.ts";
import { init } from "../src/cli/init.ts";
import { migrateReact } from "../src/cli/migrate-react.ts";
import { migrate } from "../src/cli/migrate.ts";
import { isHiddenOrVendor, walkFiles } from "../src/cli/paths.ts";
import { parseIds, runPick } from "../src/cli/pick.ts";
import { runTokensImport } from "../src/cli/tokens-import.ts";
import {
	GUARD_RULES,
	type GuardConfig,
	type GuardRule,
	loadGuardConfig,
	runGuard,
} from "../src/cli/ui-guard.ts";
import { type PartsData, runWorkarounds } from "../src/cli/workarounds.ts";
import type { PartsData as PagePartsData } from "../src/lib/testing/detectors/page.ts";

const [cmd, ...rest] = process.argv.slice(2);
const write = rest.includes("--write");
const strict = rest.includes("--strict");
const flag = (name: string) => {
	const i = rest.indexOf(`--${name}`);
	return i >= 0 ? rest[i + 1] : undefined;
};
const valueFlags = [
	"rules",
	"dir",
	"map",
	"with",
	"from",
	"to",
	"report",
	"selector",
	"viewport",
	"props",
	"tolerance",
	"theme",
	"mark",
	"out",
	"base",
	"manifest",
	"name",
	"short-name",
	"format",
	"emit",
	"agents",
	"url",
	"timeout",
	"viewports",
	"schemes",
	"baseline",
];
const isFlagValue = (i: number) => valueFlags.some((f) => rest[i - 1] === `--${f}`);
const args = rest.filter((a, i) => !a.startsWith("--") && !isFlagValue(i));

const HELP = `codeatlas-ui <command>

  init     Wire @codeatlasdev/ui into a SvelteKit or Astro project (--agents: also the hooks, MCP server, skills and AGENTS.md block of your coding agents)
  migrate  Rewrite code for renamed APIs and report what is left, per major (--from 2 --to 4; see MIGRATION.md)
  compare  compare <urlA> <urlB>: diff boxes, computed styles and pixels of the same elements at 390 and 1280px, sorted by deviation
  migrate-react  List the shadcn/Radix/Base UI/MUI imports of a React app with their replacement; fix React props in ported .svelte files
  lint     UI guard for the app: no hex colors or raw px, no inline styles, no :global(.ca-*) outside ui-guard.config.json, no literal text in templates, no word from its forbiddenTerms in template text (whole word, any case), no hard navigation (location.href = "/x", also in .ts/.js) to a route outside its reloadRoutes, and the layout rules (off-scale spacing and breakpoints, magic vh offsets, rows that cannot shrink, nested surfaces) and the mobile ones (a height in 100vh instead of var(--ca-vh), a fixed box offset from the bottom by a literal length, a fixed bottom bar without var(--ca-safe-bottom)), and native-control (a raw <select> or <input type=time|date|number|range|checkbox|radio|color> where the kit has a component); --rules a,b picks, bare --rules lists
  check    Static check of .svelte files against the library, no browser: unknown components and props (with the nearest real name), deep imports, parts that are not stable, plus the lint rules; exit 0 clean, 2 findings, 1 could not check (--changed: files changed since HEAD; --emit <agent>: a hook envelope with only the findings new since --baseline)
  doctor   Check peers, theme wiring, viewport meta, root font size and markers; one-line fixes (--fix applies the safe ones); --agents: which coding agents are set up, at which version, and what is stale
  tokens   tokens import <css|json>: turn your design tokens into theme.ts, alpha flattened and every low-contrast pair listed; tokens export --format dart: the theme and the brand as Dart for Flutter (--check fails when the file is out of date)
  theme    theme check: the build's contrast check on src/lib/theme.ts (--theme <file>), exit 1 on a pair under WCAG AA
  brand    Render the brand icons and src/generated/brand.ts without a Vite run (type-check jobs)
  workarounds  List the ca-ui-workaround(#n) markers in src and which issues are closed, and the pending ones (ca-ui-workaround(pending: reason), no issue yet); flag .ca-* selectors that target non-stable parts (read-only)
  audit    audit <url> [routes...]: render each route at 320 (reflow), 360, 390, 768 and 1280 px in light and dark, scroll to the end, run every detector and print the findings with their rule's Check, Why and Fix (exit 0 clean, 2 findings, 1 a route did not render); needs playwright and a Chromium
  pick     Open the gallery, pick numbered demos, print their ids (e.g. #012 #045) for your AI

Options:
  --write      create the missing files and apply the proposed changes (without it init only reports)
  --strict     migrate: exit 1 when a usage was left for you to finish; workarounds: exit 1 when a selector targets a non-stable part or a marker is pending
  --pending    workarounds: list only the pending markers (file:line and reason), offline
  --selector <l>  compare: CSS selectors, comma separated (default: every [data-testid])
  --viewport <l>  compare: widths, comma separated (default: 390,1280)
  --props <l>  compare: computed style properties, camelCase (default: weight, size, color, padding, margin, radius, gap)
  --tolerance <px>  compare: ignore box differences up to this many px (default: 0.5)
  --map <f>    tokens import: JSON of role -> token name (default: the shadcn names)
  --with <l>   init: also write lint, e2e and/or pwa (manifest, service worker, offline, robots, sitemap) (comma separated)
  --force      tokens import: overwrite --out
  --check      tokens export: write nothing, exit 1 when --out is missing or out of date
  --changed    check: the files changed against git HEAD plus the untracked ones
  --emit <a>   check: print the hook envelope of an agent (claude, codex, cursor, gemini, copilot, omp; add -stop for its before-it-stops hook, -start for its session-start hook) and exit 0
  --baseline   check: record the findings the project has now in .codeatlas/check-baseline.json; --emit then lists only new ones
  --agents [l] init: wire these coding agents (claude, codex, omp, cursor, gemini, copilot, opencode; auto or no list: the ones found); doctor: report them
  --format <f> check: text (default), json or agent; tokens export: dart (the only one)
  --fix        doctor: apply the safe fixes (TODO(lib#n) to ca-ui-workaround(#n))
  --dir <p>    project directory (init, brand, doctor; default: cwd)
  --url <u>    pick: gallery page to open (default: https://ui.codeatlas.com.br/gallery/)
  --timeout <s>  pick: give up after this many seconds (default: 600); audit: one page load (default: 30)
  --viewports <l>  audit: widths, comma separated (default: 360,390,768,1280; 320 always runs the reflow check)
  --schemes <l>  audit: light, dark or both (default: both)
  --format <f> audit: text (default), json or sarif (2.1.0); --json and --sarif are the short forms
  --baseline <f>  audit: write the findings to this file when it does not exist; later runs mark the findings it lacks NEW and exit 2 only for those
  --no-tap     audit: do not activate buttons to check that focus stays on them
  --out <dir>  audit: screenshots (top and end of each route, width and scheme) and report.json (default: .cache/codeatlas-ui-audit)

tokens export options: --theme <file exporting theme> (default src/lib/theme.ts) --brand <file exporting brand, a defineBrand input> --out <file> (default lib/ca_theme.dart)

brand options (same as caBrandPlugin): --theme <file exporting theme> --mark <svg>
  --out <dir> --base <url> --manifest <file> --name <text> --short-name <text>
`;

if (cmd === "init") {
	const root = resolve(flag("dir") ?? process.cwd());
	process.exit(
		init(root, {
			write,
			with: flag("with")?.split(",").filter(Boolean),
			// `--agents` alone means every agent found; a list names them.
			agents: rest.includes("--agents")
				? ((flag("agents")?.startsWith("--") ? undefined : flag("agents"))
						?.split(",")
						.filter(Boolean) ?? ["auto"])
				: undefined,
		})
			? 0
			: 1
	);
} else if (cmd === "migrate") {
	const targets = args.length ? args : ["src"];
	const files = targets.flatMap((t) => collect(resolve(t)));
	const major = (name: string) => {
		const v = flag(name);
		if (v === undefined) return undefined;
		if (!/^\d+$/.test(v)) {
			process.stderr.write(`migrate: --${name} must be a major version number, got "${v}"\n`);
			process.exit(1);
		}
		return Number(v);
	};
	const report = flag("report");
	if (report !== undefined && report !== "json" && report !== "md") {
		process.stderr.write(`migrate: --report must be json or md, got "${report}"\n`);
		process.exit(1);
	}
	process.exit(
		migrate(files, {
			write,
			strict,
			cwd: process.cwd(),
			from: major("from"),
			to: major("to"),
			report,
		})
			? 0
			: 1
	);
} else if (cmd === "compare") {
	const [urlA, urlB] = args;
	const list = (name: string) => flag(name)?.split(",").filter(Boolean);
	const viewports = list("viewport")?.map(Number);
	const tolerance = flag("tolerance");
	if (
		!urlA ||
		!urlB ||
		viewports?.some((v) => !(v > 0)) ||
		(tolerance && !(Number(tolerance) >= 0))
	) {
		process.stderr.write(
			"usage: codeatlas-ui compare <urlA> <urlB> [--selector <css,...>] [--viewport 390,1280] [--props <list>] [--tolerance <px>]\n"
		);
		process.exit(1);
	}
	process.exit(
		await runCompare(urlA, urlB, {
			selectors: list("selector"),
			viewports,
			props: list("props"),
			tolerancePx: tolerance ? Number(tolerance) : undefined,
		})
	);
} else if (cmd === "lint") {
	let config: GuardConfig;
	try {
		config = loadGuardConfig(resolve("ui-guard.config.json"));
	} catch (e) {
		console.error((e as Error).message);
		process.exit(2);
	}
	const pick = flag("rules");
	if (rest.includes("--rules") && !pick) {
		console.log(`rules: ${GUARD_RULES.join(", ")}\nchoose with --rules hex,px,breakpoint`);
		process.exit(0);
	}
	const rules = pick?.split(",").map((r) => r.trim()) as GuardRule[] | undefined;
	const unknown = rules?.filter((r) => !GUARD_RULES.includes(r));
	if (unknown?.length) {
		console.error(`unknown rule: ${unknown.join(", ")} (rules: ${GUARD_RULES.join(", ")})`);
		process.exit(2);
	}
	process.exit(runGuard(args.length ? args : ["src"], { ...config, rules }));
} else if (cmd === "check") {
	// Built to dist/bin/codeatlas-ui.js; components.json and parts.json sit one level up in dist/.
	const dist = join(dirname(fileURLToPath(import.meta.url)), "..");
	const cwd = resolve(flag("dir") ?? process.cwd());
	process.exit(
		await check(
			{
				targets: args,
				changed: rest.includes("--changed"),
				format: flag("format"),
				emit: flag("emit"),
				baseline: rest.includes("--baseline"),
			},
			{
				cwd,
				catalog: () => loadCatalog(dist),
				out: (t) => process.stdout.write(`${t}\n`),
				err: (t) => process.stderr.write(`${t}\n`),
				readStdin: readStdin,
				spill: spillTo(cwd),
			}
		)
	);
} else if (cmd === "tokens") {
	const [sub, input] = args;
	if (sub === "export") {
		const { runTokensExport } = await import("../src/cli/tokens-export.ts");
		process.exit(
			await runTokensExport(resolve(flag("dir") ?? process.cwd()), {
				format: flag("format"),
				theme: flag("theme"),
				brand: flag("brand"),
				out: flag("out"),
				check: rest.includes("--check"),
			})
		);
	}
	if (sub !== "import" || !input) {
		process.stderr.write(
			"usage: codeatlas-ui tokens import <css|json> [--map <json>] [--out <file>] [--force] [--strict]\n       codeatlas-ui tokens export --format dart [--theme <file>] [--brand <file>] [--out <file>] [--check]\n"
		);
		process.exit(1);
	}
	process.exit(
		runTokensImport(input, {
			map: flag("map"),
			out: flag("out"),
			force: rest.includes("--force"),
			strict,
			cwd: process.cwd(),
		})
	);
} else if (cmd === "doctor") {
	const root = resolve(flag("dir") ?? process.cwd());
	process.exit(
		rest.includes("--agents")
			? runAgentsDoctor(root).code
			: runDoctor(root, { fix: rest.includes("--fix") }).code
	);
} else if (cmd === "migrate-react") {
	const targets = args.length ? args : ["src"];
	const files = targets.flatMap((t) => collect(resolve(t), /\.(svelte|tsx|jsx)$/));
	process.exit(migrateReact(files, { write, cwd: process.cwd() }) ? 0 : 1);
} else if (cmd === "workarounds") {
	// Built to dist/bin/codeatlas-ui.js; the stable-parts list sits one level up in dist/.
	const partsFile = join(dirname(fileURLToPath(import.meta.url)), "..", "parts.json");
	const parts: PartsData | undefined = existsSync(partsFile)
		? JSON.parse(readFileSync(partsFile, "utf8"))
		: undefined;
	const pendingOnly = rest.includes("--pending");
	process.exit(await runWorkarounds(args.length ? args : ["src"], { parts, strict, pendingOnly }));
} else if (cmd === "audit") {
	// Built to dist/bin/codeatlas-ui.js; the manifests sit one level up in dist/. Lazy: only `audit` needs the engine.
	const dist = join(dirname(fileURLToPath(import.meta.url)), "..");
	const readDist = <T>(file: string): T | undefined =>
		existsSync(join(dist, file)) ? JSON.parse(readFileSync(join(dist, file), "utf8")) : undefined;
	const { runAuditCommand } = await import("../src/cli/audit/command.ts");
	process.exit(
		await runAuditCommand(
			{
				url: args[0],
				routes: args.slice(1),
				viewports: flag("viewports"),
				schemes: flag("schemes"),
				format: flag("format"),
				baseline: flag("baseline"),
				out: flag("out"),
				timeout: flag("timeout"),
				json: rest.includes("--json"),
				sarif: rest.includes("--sarif"),
				noTap: rest.includes("--no-tap"),
			},
			{
				version: readDist<{ version: string }>("components.json")?.version ?? "0.0.0",
				parts: readDist<PagePartsData>("parts.json"),
			}
		)
	);
} else if (cmd === "pick") {
	const ids = args.length ? parseIds(args.join(",")) : [];
	if (!ids) {
		process.stderr.write("pick: ids must be catalog numbers such as 12, 012 or #012\n");
		process.exit(1);
	}
	const seconds = Number(flag("timeout") ?? 600);
	if (!(seconds > 0)) {
		process.stderr.write("pick: --timeout must be a positive number of seconds\n");
		process.exit(1);
	}
	const abort = new AbortController();
	process.once("SIGINT", () => abort.abort());
	try {
		await runPick({ gallery: flag("url"), ids, timeoutMs: seconds * 1000, signal: abort.signal });
		process.exit(0);
	} catch (e) {
		process.stderr.write(`${(e as Error).message}\n`);
		process.exit(1);
	}
} else if (cmd === "theme") {
	if (args[0] !== "check") {
		process.stderr.write("usage: codeatlas-ui theme check [--theme <file>] [--dir <path>]\n");
		process.exit(1);
	}
	const { runThemeCheck } = await import("../src/cli/theme-check.ts");
	process.exit(
		await runThemeCheck(resolve(flag("dir") ?? process.cwd()), { theme: flag("theme") })
	);
} else if (cmd === "brand") {
	const root = resolve(flag("dir") ?? process.cwd());
	// Lazy: only `brand` needs the renderer (native resvg); init/migrate start without it.
	const { runBrandCommand } = await import("../src/cli/brand.ts");
	process.exit(
		await runBrandCommand(root, {
			theme: flag("theme"),
			mark: flag("mark"),
			outDir: flag("out"),
			base: flag("base"),
			manifestFile: flag("manifest"),
			name: flag("name"),
			shortName: flag("short-name"),
		})
	);
} else {
	process.stdout.write(HELP);
	process.exit(cmd === "--help" || cmd === "-h" || !cmd ? 0 : 1);
}

/** The hook input an agent pipes in; nothing when run by hand in a terminal, and never longer than a second. */
function readStdin(): Promise<string> {
	if (process.stdin.isTTY) return Promise.resolve("");
	return new Promise((done) => {
		let data = "";
		const finish = () => done(data);
		setTimeout(finish, 1000).unref();
		process.stdin.setEncoding("utf8");
		process.stdin.on("data", (c) => {
			data += c;
		});
		process.stdin.on("end", finish);
	});
}

// A declaration, not a const: the commands above run at module load and call it before this line.
function collect(path: string, pattern = /\.(svelte|ts|js|astro|mdx|css)$/): string[] {
	return walkFiles(path, { skip: isHiddenOrVendor, test: (name) => pattern.test(name) });
}
