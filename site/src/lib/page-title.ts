// The <title> of every page, written for someone who found it in a search and has never heard of the library.
import { clip } from "./page-meta.ts";

const SITE_NAME = "CodeAtlas UI";

/** A result cuts a longer title. */
export const TITLE_MAX = 65;

/**
 * Every title says Svelte once: the page's own words, or the site's name when they do not. The page's own words come
 * first: a long title gives up the end of the site's name, then all of it.
 */
export function fullTitle(title: string): string {
	if (title.includes(SITE_NAME)) return clip(title, TITLE_MAX);
	const names = [title.includes("Svelte") ? SITE_NAME : `${SITE_NAME} for Svelte 5`, SITE_NAME];
	// A component's title leads with the words of a search and stays under 60.
	const max = title.startsWith("Svelte ") ? 59 : TITLE_MAX;
	const whole = names.map((name) => `${title} · ${name}`).find((t) => t.length <= max);
	return (
		whole ??
		clip(
			title.replace(/: Svelte 5 [a-z ]+$/, (end) => (title.length > TITLE_MAX ? "" : end)),
			TITLE_MAX
		)
	);
}

/** Pages whose own name is not what someone types: the words of the search, said once. */
const SEARCHED: Record<string, string> = {
	"Date picker": "Svelte date picker, range and time",
	useForm: "Svelte form validation (useForm)",
	"Static forms": "Svelte forms without JavaScript",
	Toast: "Svelte toast notifications (Toaster)",
	AppShell: "Svelte app shell layout (AppShell)",
	"Charts overview": "Svelte charts on Apache ECharts",
	"Drawer (navigation)": "Svelte navigation drawer",
	"Inputs overview": "Svelte form components and inputs",
	"Display overview": "Svelte data display components",
	"Feedback overview": "Svelte dialog, toast and feedback components",
	"Navigation overview": "Svelte navigation components",
	"Layout overview": "Svelte layout components",
	"Surfaces overview": "Svelte card and surface components",
	"Foundation overview": "Svelte design tokens: colors, type, shadows",
	Compare: "CodeAtlas UI vs shadcn-svelte, Bits UI, Skeleton, Flowbite",
	"Docs kit overview": "Svelte documentation site components",
};

/** `KpiCard` as someone types it: "KPI card". */
const spoken = (name: string) =>
	name
		.replace(/([a-z])([A-Z])/g, "$1 $2")
		.toLowerCase()
		.replace(/\b(ai|kpi|pdf|pin|qr|tv)\b/g, (short) => short.toUpperCase());

/** A docs page named after what the library exports is a component; a guide or an overview keeps its own title. */
export const docTitle = (title: string, components: ReadonlySet<string>): string => {
	const searched = SEARCHED[title];
	if (searched) return searched;
	const known = new Map([...components].map((c) => [c.toLowerCase(), c]));
	const names = title
		.split(/, | and /)
		.map((part) => known.get(part.replaceAll(" ", "").toLowerCase()));
	if (!names.every((name) => name !== undefined)) return title;
	const [first = "", ...more] = names;
	if (more.length) return `Svelte ${names.map(spoken).join(", ")} components`;
	const words = spoken(first);
	return words.includes(" ") ? `Svelte ${words} (${first})` : `Svelte ${words} component`;
};

export const demoTitle = (component: string, variant: string): string =>
	`${component}, ${variant}: Svelte 5 example`;
