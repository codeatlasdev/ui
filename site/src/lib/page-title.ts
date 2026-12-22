// The <title> of every page, written for someone who found it in a search and has never heard of the library.

const SITE_NAME = "CodeAtlas UI";

/** Every title says Svelte 5 once: the page's own words, or the site's name when they do not. */
export const fullTitle = (title: string): string => {
	if (title.includes(SITE_NAME)) return title;
	return `${title} · ${SITE_NAME}${title.includes("Svelte 5") ? "" : " for Svelte 5"}`;
};

/** A docs page named after what the library exports is a component; a guide or an overview keeps its own title. */
export const docTitle = (title: string, components: ReadonlySet<string>): string => {
	const parts = title.split(/, | and /);
	if (!parts.every((p) => components.has(p.replaceAll(" ", "")))) return title;
	return `${title}: Svelte 5 component${parts.length > 1 ? "s" : ""}`;
};

export const demoTitle = (component: string, variant: string): string =>
	`${component}, ${variant}: Svelte 5 example`;
