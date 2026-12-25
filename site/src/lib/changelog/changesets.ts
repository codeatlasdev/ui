// The changesets of one release, read from its CHANGELOG section (Changesets format) and filed by what a reader looks
// for: the list a release page shows when a pull request is too large a unit to name what changed.
import type { ChangeKind } from "./model.ts";

export interface Changeset {
	kind: Extract<ChangeKind, "feat" | "fix">;
	/** Markdown, the hash removed. */
	text: string;
}

export interface ChangesetGroup {
	label: string;
	changes: Changeset[];
}

/** First match wins, read on the first paragraph: the author names the component first and the place it shows later. */
const PHONES = "Phones and touch";
const GROUPS: readonly [label: string, about: RegExp][] = [
	[PHONES, /^(On an? (phone|iPhone)|On Android|Phones|A phone|`keyboardAware)/],
	["AI chat", /^.{0,60}(\/chat`|\b(MessageComposer|ChatThreadList|FloatingWindow)\b)/],
	[
		"Checks and audit",
		/^`?(codeatlas-ui )?(audit|check|lint)\b|\baudit\b|\bdetectors?\b|check_svelte|checkNavRoutes|workaround/i,
	],
	[
		"Agents, recipes and command line",
		/\bMCP\b|\b(recipes?|doctor|migrate|search_ui|Claude Code)\b|components\.json|codeatlas-ui (init|template|component)/,
	],
	["Docs kit", /\bDocs(Shell|Header|Nav|Search|Menu)?\b|ca-prose|\bdocs\b/],
	[
		PHONES,
		/\b(iPhone|finger|scrim|bridgeOverlaysToHistory|narrow screen|touch screens|double tap)\b|^.{0,60}\bon a phone\b/i,
	],
	[
		"Charts and map",
		/^(?!New:).*\b\w*(Chart|Sparkline|Heatmap|ActivityStrip|TimePlayer|pointLayer)\b|^A chart\b|\bof a chart\b/,
	],
	[
		"Forms and editors",
		/\b\w*(Field|Form|Calendar|Picker|CheckboxGroup|Slider|Builder|BlockEditor|SaveBar|UnsavedGuard|Checkbox(es)?|errorMessage|FilterBar)\b/,
	],
	[
		"Theme and style",
		/\blook\b|\b(themes?|transparency|CSS variables|monospace|light and dark|forced colou?rs|style sheets?)\b/i,
	],
	["Tables, lists and boards", /\b(\w*Table|\w*List|Kanban|TreeView|Timeline|PeriodStepper)\b/],
	[
		"App shell, errors and loading",
		/\b(AppShellLayout|PageShell|\w*Nav\w*|AccountMenu|Error\w*|OfflinePage|EnvBanner|releaseWatch|createResource|createErrorHandler|Rail|navigationTransition|NotificationCenter|caThemeHandle|rtl|restoreUser|restWhenAway|unsaved edits)\b/,
	],
	[
		"Overlays and feedback",
		/\b(Dialog|Sheet|Drawer|Toaster?|toast|menu|Tour|WhatsNewModal|dialogs?|InstallPrompt)\b/,
	],
];
const REST = "Other components";

export function parseChangesets(changelogMd: string): Changeset[] {
	const out: Changeset[] = [];
	let kind: Changeset["kind"] = "fix";
	for (const line of changelogMd.split("\n")) {
		if (line.startsWith("### ")) kind = /^### (Major|Minor)/.test(line) ? "feat" : "fix";
		const [, first] = /^- [0-9a-f]{7}: (.*)$/.exec(line) ?? [];
		if (first !== undefined) out.push({ kind, text: first });
		else if (out.length && !line.startsWith("### ")) {
			const last = out[out.length - 1] as Changeset;
			last.text += `\n${line.replace(/^ {2}/, "")}`;
		}
	}
	// The line that names a migration entry is for the tools: the page lists those entries itself.
	return out.map((c) => ({ ...c, text: c.text.replace(/^Migration: .*$/gm, "").trim() }));
}

const labelOf = ({ text }: Changeset): string => {
	const about = text.split("\n\n")[0] as string;
	return GROUPS.find(([, re]) => re.test(about))?.[0] ?? REST;
};

/** What is new before what is fixed, in each group; groups in the order of the list above. */
export function groupChangesets(changelogMd: string): ChangesetGroup[] {
	const all = parseChangesets(changelogMd);
	const by = new Map<string, Changeset[]>();
	for (const c of all) by.set(labelOf(c), [...(by.get(labelOf(c)) ?? []), c]);
	return [...new Set(GROUPS.map(([label]) => label)), REST].flatMap((label) => {
		const changes = by.get(label);
		return changes
			? [{ label, changes: changes.toSorted((a, b) => a.kind.localeCompare(b.kind)) }]
			: [];
	});
}
