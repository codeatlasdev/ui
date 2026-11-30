import { isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { presetContrastIssues } from "../lib/theme/contrast.js";
import { defineTheme, missingAliases } from "../lib/theme/define.js";

export interface ThemeCheckOptions {
	/** Module exporting `theme` (or a default export). Plain `.js`/`.mjs`, or `.ts` when the runtime strips types (Bun, Node 22.18+). @default "src/lib/theme.ts" */
	theme?: string;
	log?: (msg: string) => void;
}

/**
 * `codeatlas-ui theme check` (#829): the build's contrast check on the app's theme, without a Vite run.
 * Every hand-set colour pair under WCAG AA is listed with its preset, scheme and measured ratio, and the
 * exit code is 1, so CI fails before a build does. Colour roles a partial `aliases` map leaves to the
 * preset are listed as a note (exit 0).
 */
export async function runThemeCheck(root: string, o: ThemeCheckOptions = {}): Promise<0 | 1> {
	const log = o.log ?? console.log;
	const file = resolve(root, o.theme ?? "src/lib/theme.ts");
	let theme: unknown;
	try {
		const mod = await import(pathToFileURL(isAbsolute(file) ? file : resolve(file)).href);
		theme = mod.theme ?? mod.default ?? {};
	} catch (e) {
		log(
			`theme check: cannot load the theme from ${file}: ${e instanceof Error ? e.message : String(e)}`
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
	const issues = presetContrastIssues(resolved);
	for (const i of issues) log(`theme check: ${i.message}`);
	const missing = missingAliases(resolved.aliases);
	if (missing.length)
		log(
			`theme check: note: ${missing.length} colour role(s) left to the preset by aliases: ${missing.join(", ")}`
		);
	if (issues.length) {
		log(`theme check: ${issues.length} pair(s) under WCAG AA.`);
		return 1;
	}
	log("theme check: no contrast issue.");
	return 0;
}
