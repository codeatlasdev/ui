// What a build says about contrast: one line per process (#2424).
import { presetContrastIssues } from "./contrast.js";
import { missingAliases, type ResolvedTheme } from "./define.js";

/** What this process already printed: tools load the Vite config more than once (#2424). */
const printed = ((globalThis as Record<symbol, unknown>)[Symbol.for("ca-ui.contrast")] ??=
	new Set<string>()) as Set<string>;

const once = (line: string) => {
	if (printed.has(line)) return;
	printed.add(line);
	console.warn(line);
};

/** The pairs named in the one line; `theme check` lists them all. */
const NAMED = 4;

/**
 * Report `presetContrastIssues`, and the colour roles a partial `aliases` map leaves to the preset. Build tooling
 * (`caThemePlugin`, `caUI`) calls it with the app's theme: `contrast: "warn"` (default) prints one line per
 * process, `contrast: "error"` throws one error listing them all, so a build below AA fails. A pair the theme
 * lists in `acceptedContrast` is silent here; `codeatlas-ui theme check` still lists it.
 */
export function warnPresetContrast(
	t: Pick<ResolvedTheme, "presets" | "aliases" | "contrast"> &
		Partial<Pick<ResolvedTheme, "glass" | "defaultPreset" | "acceptedContrast">>,
	tool: string
): void {
	const issues = presetContrastIssues(t).filter((i) => !t.acceptedContrast?.includes(i.pair));
	const count = `${issues.length} contrast pair${issues.length === 1 ? "" : "s"} under WCAG AA`;
	if (t.contrast === "error" && issues.length)
		throw new Error(
			`[codeatlasdev/ui] ${tool}: ${count} (theme option contrast: "error"):\n${issues.map((i) => `- ${i.message}`).join("\n")}`
		);
	if (issues.length) {
		const names = issues.slice(0, NAMED).map((i) => i.pair);
		if (issues.length > NAMED) names.push(`${issues.length - NAMED} more`);
		once(
			`[codeatlasdev/ui] ${count} (${names.join(", ")}). Details: bunx codeatlas-ui theme check. To keep one, list it in the theme's acceptedContrast.`
		);
	}
	const missing = missingAliases(t.aliases);
	if (missing.length)
		once(
			`[codeatlasdev/ui] ${tool}: aliases maps some colour roles but leaves ${missing.length} to the preset (${missing.join(", ")}). Map them too, or the preset's colours show next to yours.`
		);
}
