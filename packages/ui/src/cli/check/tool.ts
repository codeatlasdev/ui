import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { I18N_QUIET_NOTE, quietI18n } from "../i18n-quiet.ts";
import { isInProject } from "../paths.ts";
import { loadGuardConfig } from "../ui-guard-config.ts";
import type { Catalog } from "./catalog.ts";
import { agentReport } from "./format.ts";
import { CHECKED, runCheck } from "./run.ts";
import { checkSource } from "./source.ts";
import { addTypeErrors, type SvelteCheck } from "./type-check.ts";
import type { CheckResult } from "./types.ts";

/** What `check_svelte` takes: the text of a file, or the path of one. */
export type CheckInput = { source: string; file?: string } | { path: string; types?: boolean };

/** The outcome of one `check_svelte` call: the text to show and whether the file could be checked at all. */
export interface ToolAnswer {
	text: string;
	ok: boolean;
	result?: CheckResult;
}

/**
 * The engine of the MCP tool `check_svelte`: the same checks as `codeatlas-ui check`, for a source string or a
 * file under `cwd`. Findings come with their fix; a clean file answers `✓ pass`.
 */
export function checkSvelte(
	input: CheckInput,
	catalog: Catalog,
	cwd = process.cwd(),
	svelteCheck?: SvelteCheck
): ToolAnswer {
	const notes: string[] = [];
	const config = loadGuardConfig(resolve(cwd, "ui-guard.config.json"));
	let result: CheckResult;
	if ("path" in input) {
		const path = resolve(cwd, input.path);
		if (!isInProject(cwd, path))
			return {
				ok: false,
				text: `${input.path}: outside the project. Pass its text as \`source\`.`,
			};
		if (!CHECKED.test(path) || !existsSync(path))
			return { ok: false, text: `${input.path}: not a .svelte, .astro or .css file that exists` };
		result = runCheck([input.path], catalog, { cwd, ...config });
		if (input.types) notes.push(...addTypeErrors(cwd, result, svelteCheck).notes);
	} else {
		const file = input.file ?? "Component.svelte";
		try {
			result = {
				files: [file],
				findings: checkSource(file, input.source, catalog, config),
				errors: [],
			};
		} catch (e) {
			result = { files: [file], findings: [], errors: [{ file, message: (e as Error).message }] };
		}
	}
	const quieted = quietI18n(result, cwd, config.i18nOn);
	if (result.errors.length && !result.findings.length)
		return {
			ok: false,
			result,
			text: result.errors.map((e) => `${e.file}: could not check: ${e.message}`).join("\n"),
		};
	const text = agentReport(result, "check_svelte") || "✓ pass";
	if (quieted) notes.push(I18N_QUIET_NOTE);
	return { ok: true, result, text: [text, ...notes].join("\n") };
}
