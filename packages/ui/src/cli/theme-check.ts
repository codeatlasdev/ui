import { readFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
	checkTokens,
	type PresetContrastIssue,
	presetContrastIssues,
} from "../lib/theme/contrast.js";
import { defineTheme, missingAliases } from "../lib/theme/define.js";

export interface ThemeCheckOptions {
	/** Module exporting `theme` (or a default export). Plain `.js`/`.mjs`, or `.ts` when the runtime strips types (Bun, Node 22.18+). @default "src/lib/theme.ts" */
	theme?: string;
	/** A JSON file of `--ca-*` tokens the app applies at runtime (`colorScheme.setTokens`): checked over the default preset instead of a theme module (#1799). */
	tokens?: string;
	log?: (msg: string) => void;
	/** Print `{ issues, missingAliases }` instead of lines; a theme that does not load is told on stderr. */
	json?: boolean;
}

/** What to do when the theme module does not load outside the app's bundler. */
const LOAD_HINT =
	"A theme module must load in plain Bun or Node: a plain object with `import type` only (no runes, no $lib or #lib alias). Tokens the app derives at runtime are checked with --tokens <json>.";

/** The first module of the app in an error's stack: the import that failed, which may not be the theme file itself. */
function failedModule(e: unknown, root: string): string | undefined {
	const stack = e instanceof Error ? (e.stack ?? "") : "";
	const at = /(file:\/\/\S+?|\/\S+?)\.(?:[cm]?[jt]s|svelte)(?=:\d)/.exec(stack)?.[0];
	if (!at) return undefined;
	return relative(root, at.startsWith("file:") ? fileURLToPath(at) : at);
}

/** The report on stdout; exit 1 with an issue. */
function report(
	issues: PresetContrastIssue[],
	missingAliases: string[],
	{ json, log = console.log }: ThemeCheckOptions,
	accepted: readonly string[] = []
): 0 | 1 {
	const kept = (i: PresetContrastIssue) => accepted.includes(i.pair);
	const open = issues.filter((i) => !kept(i)).length;
	if (json)
		log(
			JSON.stringify(
				{ issues: issues.map((i) => ({ ...i, accepted: kept(i) })), missingAliases },
				null,
				2
			)
		);
	else {
		for (const i of issues)
			log(`theme check: [${i.pair}${kept(i) ? ", accepted" : ""}] ${i.message}`);
		if (missingAliases.length)
			log(
				`theme check: note: ${missingAliases.length} colour role(s) left to the preset by aliases: ${missingAliases.join(", ")}`
			);
		log(
			open
				? `theme check: ${open} pair(s) under WCAG AA.`
				: issues.length
					? `theme check: ${issues.length} accepted pair(s) under WCAG AA, none other.`
					: "theme check: no contrast issue."
		);
	}
	return open ? 1 : 0;
}

function runTokensCheck(
	root: string,
	file: string,
	o: ThemeCheckOptions,
	log: (msg: string) => void
): 0 | 1 {
	let vars: unknown;
	try {
		vars = JSON.parse(readFileSync(resolve(root, file), "utf8"));
	} catch (e) {
		log(`theme check: cannot read ${file}: ${e instanceof Error ? e.message : String(e)}`);
		return 1;
	}
	if (!vars || typeof vars !== "object" || Object.values(vars).some((v) => typeof v !== "string")) {
		log(
			`theme check: ${file} must be one object of token names to colours: { "--ca-brand-fill": "#2563eb" }`
		);
		return 1;
	}
	const issues = checkTokens(vars as Record<string, string>, { name: file });
	return report(issues, [], o);
}

/**
 * `codeatlas-ui theme check` (#829): the build's contrast check on the app's theme, without a Vite run.
 * Every hand-set colour pair under WCAG AA is listed with its preset, scheme and measured ratio, and the
 * exit code is 1, so CI fails before a build does. Colour roles a partial `aliases` map leaves to the
 * preset are listed as a note (exit 0).
 */
export async function runThemeCheck(root: string, o: ThemeCheckOptions = {}): Promise<0 | 1> {
	const log = o.json ? console.error : (o.log ?? console.log);
	if (o.tokens) return runTokensCheck(root, o.tokens, o, log);
	const file = resolve(root, o.theme ?? "src/lib/theme.ts");
	let theme: unknown;
	try {
		const mod = await import(pathToFileURL(isAbsolute(file) ? file : resolve(file)).href);
		theme = mod.theme ?? mod.default ?? {};
	} catch (e) {
		const where = failedModule(e, root);
		log(
			`theme check: cannot load the theme from ${file}: ${e instanceof Error ? e.message : String(e)}${where && resolve(root, where) !== file ? ` (in ${where}, imported by it)` : ""}. ${LOAD_HINT}`
		);
		return 1;
	}
	let resolved: ReturnType<typeof defineTheme>;
	try {
		resolved = defineTheme(theme as Parameters<typeof defineTheme>[0]);
	} catch (e) {
		log(`theme check: ${e instanceof Error ? e.message : String(e)}`);
		return 1;
	}
	return report(
		presetContrastIssues(resolved),
		missingAliases(resolved.aliases),
		o,
		resolved.acceptedContrast
	);
}
