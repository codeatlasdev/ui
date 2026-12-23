// The <title> of every page, written for someone who found it in a search and has never heard of the library.
import { clip } from "./page-meta.ts";

const SITE_NAME = "CodeAtlas UI";

/** A result cuts a longer title. */
export const TITLE_MAX = 65;

/**
 * Every title says Svelte 5 once: the page's own words, or the site's name when they do not. The page's own words come
 * first: a long title gives up the end of the site's name, then all of it.
 */
export function fullTitle(title: string): string {
	if (title.includes(SITE_NAME)) return clip(title, TITLE_MAX);
	const names = [title.includes("Svelte 5") ? SITE_NAME : `${SITE_NAME} for Svelte 5`, SITE_NAME];
	const whole = names.map((name) => `${title} · ${name}`).find((t) => t.length <= TITLE_MAX);
	return (
		whole ??
		clip(
			title.replace(/: Svelte 5 [a-z ]+$/, (end) => (title.length > TITLE_MAX ? "" : end)),
			TITLE_MAX
		)
	);
}

/** A docs page named after what the library exports is a component; a guide or an overview keeps its own title. */
export const docTitle = (title: string, components: ReadonlySet<string>): string => {
	const parts = title.split(/, | and /);
	if (!parts.every((p) => components.has(p.replaceAll(" ", "")))) return title;
	return `${title}: Svelte 5 component${parts.length > 1 ? "s" : ""}`;
};

export const demoTitle = (component: string, variant: string): string =>
	`${component}, ${variant}: Svelte 5 example`;
