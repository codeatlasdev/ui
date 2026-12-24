// One list for the gallery: numbered demos (the API catalog) and full pages (templates).
// A demo is a component rendered by `/gallery/stage/<id>/`; a page is an existing route under
// `/templates/` shown at its real size in an iframe.
import catalog from "../../public/api/v1/catalog.json";
import { groupLabel } from "../components/gallery/labels.ts";
import { followOnly } from "./page-meta.ts";
import { PAGE_SPECS } from "./page-specs.ts";

export type GalleryKind = "demo" | "page";

export interface GalleryItem {
	/** Demo: `001`. Page: `page-admin-dashboard`. Unique across both and used in `/gallery/<id>/`. */
	id: string;
	kind: GalleryKind;
	/** Demo: the docs group (`inputs`). Page: always `pages`. */
	group: string;
	/** Demo: the docs page (`button`). Page: the family (`Admin app`). */
	page: string;
	title: string;
	summary: string;
	tags: string[];
	components: string[];
	/** Demo: `<group>/<page>/<Variant>` under src/demos. Page: undefined. */
	path?: string;
	/** Page: same-site route shown in the iframe. */
	route?: string;
	/** Same-site docs link (demo section, or the page route). */
	docs: string;
	/** Work-in-progress page examples. */
	beta: boolean;
	/** Motion demos expose a replay button in the viewer. */
	motion: boolean;
	/** Page needs a login (admin app): the stage keeps the demo session. */
	auth?: boolean;
}

export const PAGE_FAMILIES = [...new Set(PAGE_SPECS.map((p) => p.family))];

/** "States" says nothing alone: a demo is named by its component first, "Button: states". */
export function demoName(page: string, title: string, components: readonly string[]): string {
	const slug = page.replaceAll("-", "");
	const name = components.find((c) => c.toLowerCase() === slug) ?? groupLabel(page);
	if (title.toLowerCase().startsWith(name.toLowerCase())) return title;
	// "Full width" goes down a letter; "SSR" and "DataTable" keep theirs.
	const rest = /^[A-Z][a-z]*(\s|$)/.test(title) ? title[0].toLowerCase() + title.slice(1) : title;
	return `${name}: ${rest}`;
}

const demos: GalleryItem[] = catalog.elements.map((e) => ({
	id: e.id,
	kind: "demo",
	group: e.group,
	page: e.page,
	title: demoName(e.page, e.title, e.components),
	summary: e.summary,
	tags: e.tags,
	components: e.components,
	path: `${e.group}/${e.page}/${e.variant}`,
	docs: `${new URL(e.demo).pathname}/${new URL(e.demo).hash}`,
	beta: false,
	motion: e.group === "motion",
}));

const pages: GalleryItem[] = PAGE_SPECS.map((p) => ({
	id: `page-${p.slug}`,
	kind: "page",
	group: "pages",
	page: p.family,
	title: p.title,
	summary: p.summary,
	tags: [...p.tags, ...(p.beta ? ["beta"] : [])],
	components: p.components,
	route: p.route,
	docs: p.route,
	beta: p.beta ?? false,
	motion: false,
	auth: p.auth,
}));

/** The demos in catalog order, then the full pages, which `/templates/` shows on their own. */
export const ITEMS: GalleryItem[] = [...demos, ...pages];

/** What /gallery/ lists: a screen the admin shows again behind its sign-in is counted and shown once. */
export const LISTED = ITEMS.filter((i) => i.kind === "demo" || !followOnly(`/gallery/${i.id}/`));

export const itemById = (id: string): GalleryItem | undefined => ITEMS.find((i) => i.id === id);

/** Neighbours inside a list (the viewer pages through the filtered set, else the whole list). */
export function neighbours(ids: string[], id: string): { prev?: string; next?: string } {
	const i = ids.indexOf(id);
	if (i < 0) return {};
	return { prev: ids[i - 1], next: ids[i + 1] };
}
