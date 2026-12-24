/**
 * `codeatlas-ui doctor` (#383): offline checks of how an app uses the library, each finding with a
 * file:line when it has one and a one-line fix. `--fix` applies only the safe ones (a marker rename);
 * everything else is a hint, never a guess. Exit 1 when a finding is an error.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { astroStyleFindings } from "./doctor-astro.ts";
import { guardCommands, lintGuardFinding, selectorFinding } from "./doctor-guard.ts";
import { optionalPeerFindings, sheetFindings } from "./doctor-imports.ts";
import { localeFindings } from "./doctor-locale.ts";
import { lookFindings } from "./doctor-look.ts";
import { spaFindings } from "./doctor-spa.ts";
import {
	hookFindings,
	noFrameworkFinding,
	rootFontFindings,
	viewportFinding,
	wiringFindings,
} from "./doctor-wiring.ts";
import { detectFramework } from "./init.ts";
import { isHiddenOrVendor, lineOf, relPosix, walkFiles } from "./paths.ts";
import { loadGuardConfig } from "./ui-guard-config.ts";

export interface Finding {
	id: string;
	level: "error" | "warn";
	message: string;
	fix: string;
	file?: string;
	line?: number;
}

interface Pkg {
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
}

export interface DoctorOptions {
	fix?: boolean;
	log?: (line: string) => void;
	/** A class of an opt-in style sheet to the import that ships it (`optInSheets` of `parts.json`). */
	sheetOf?: ReadonlyMap<string, string>;
	/** `--profile`, else the config file's: `native` (a desktop window) skips the viewport meta and root size checks. */
	profile?: string;
}

const SOURCE = /\.(svelte|ts|js|astro|mdx|css|html)$/;
const walk = (dir: string): string[] =>
	walkFiles(dir, { skip: isHiddenOrVendor, test: (name) => SOURCE.test(name) });

/** Lowest major.minor a range admits (`^5.10.0`, `~5.3`, `5.40.1`, `>=5.33`), or null for `workspace:*`, `latest`... */
function floor(range: string | undefined): [number, number] | null {
	const m = range?.match(/(\d+)\.(\d+)/);
	return m ? [Number(m[1]), Number(m[2])] : null;
}

function peerFindings(deps: Record<string, string>, installed: (n: string) => string | undefined) {
	const out: Finding[] = [];
	const svelte = floor(installed("svelte") ?? deps.svelte);
	if (svelte && (svelte[0] < 5 || (svelte[0] === 5 && svelte[1] < 33)))
		out.push({
			id: "peer-svelte",
			level: "error",
			message: `svelte ${svelte.join(".")} is below the 5.33 the library needs`,
			fix: "bun add svelte@^5.33",
		});
	const kit = deps["@sveltejs/kit"];
	const k = floor(installed("@sveltejs/kit") ?? kit);
	if (k && !(k[0] === 3 || (k[0] === 2 && k[1] >= 12)))
		out.push({
			id: "peer-kit",
			level: "error",
			message: `@sveltejs/kit ${k.join(".")} is outside ^2.12 || ^3`,
			fix: "bun add @sveltejs/kit@^2.12 (or ^3)",
		});
	return out;
}

const TODO = /(TODO\(lib#(\d+)\)):?/g;

/** `TODO(lib#n)` is the other marker spelling; `workarounds` only reads `ca-ui-workaround(#n)`. */
function markerFindings(files: string[], root: string, fix: boolean): Finding[] {
	const out: Finding[] = [];
	for (const file of files.filter((f) => /\.(svelte|ts|js|astro|mdx|css)$/.test(f))) {
		const src = readFileSync(file, "utf8");
		const hits = [...src.matchAll(TODO)];
		for (const h of hits)
			out.push({
				id: "marker-todo",
				level: "warn",
				message: `TODO(lib#${h[2]}) is not read by \`workarounds\``,
				fix: `write ca-ui-workaround(#${h[2]}): reason (doctor --fix does it)`,
				file: relPosix(root, file),
				line: lineOf(src, h.index ?? 0),
			});
		if (fix && hits.length)
			writeFileSync(
				file,
				src.replace(TODO, (_, __, n) => `ca-ui-workaround(#${n}):`)
			);
	}
	return fix ? [] : out;
}

export function runDoctor(
	root: string,
	{ fix = false, log = console.log, sheetOf = new Map(), profile }: DoctorOptions = {}
): { findings: Finding[]; code: number } {
	const pkgPath = join(root, "package.json");
	const pkg: Pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, "utf8")) : {};
	const deps = { ...pkg.dependencies, ...pkg.devDependencies };
	const installed = (name: string): string | undefined => {
		const file = join(root, "node_modules", name, "package.json");
		return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).version : undefined;
	};

	const framework = detectFramework(root);
	if (!framework) {
		const findings = [noFrameworkFinding(root)];
		for (const f of findings) log(`error ${f.message}\n      fix: ${f.fix}`);
		return { findings, code: 1 };
	}
	const files = walk(join(root, "src")).concat(
		["vite.config.ts", "vite.config.js", "astro.config.mjs", "astro.config.ts"]
			.map((f) => join(root, f))
			.filter(existsSync)
	);
	const commands = guardCommands(root);
	const web = loadGuardConfig(join(root, "ui-guard.config.json"), profile).profile === "web";

	const findings = [
		...peerFindings(deps, installed),
		...optionalPeerFindings(files, root),
		...(framework === "astro" ? astroStyleFindings(root, files) : wiringFindings(root, files)),
		...(framework === "sveltekit" ? hookFindings(root) : []),
		...(framework === "vite-spa" ? spaFindings(root, files) : []),
		// A window has no notch to fit and sets its own desktop type scale (#1797).
		...(web ? [...viewportFinding(root), ...rootFontFindings(files, root)] : []),
		...sheetFindings(files, root, sheetOf),
		...markerFindings(files, root, fix),
		...selectorFinding(files, root, commands),
		...localeFindings(files, root),
		...lookFindings(files, root),
		...lintGuardFinding(commands),
	];
	for (const f of findings) {
		const at = f.file ? `${f.file}${f.line ? `:${f.line}` : ""} ` : "";
		log(`${f.level.padEnd(5)} ${at}${f.message}\n      fix: ${f.fix}`);
	}
	log(
		findings.length
			? `\n${findings.length} finding${findings.length === 1 ? "" : "s"}.`
			: "doctor: no problems found."
	);
	return { findings, code: findings.some((f) => f.level === "error") ? 1 : 0 };
}
