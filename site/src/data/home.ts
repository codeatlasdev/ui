// The products the home page shows. Each is a live example under /templates/ with a theme file of its own: its colour,
// its picture and its file come from there, so the page cannot say something the example does not do.
import type { ThemeOptions } from "@codeatlasdev/ui/astro";
import type { WorldId } from "../components/home/worlds.ts";
import { ITEMS } from "../lib/gallery-items.ts";

export interface HomeProduct {
	id: WorldId;
	/** Completes "Open Stride, a ..." */
	noun: string;
	name: string;
	route: string;
	color: string;
}

const PRODUCTS = [
	{ id: "stride", noun: "running coach", name: "Stride", route: "/templates/stride/" },
	{ id: "tide", noun: "bank", name: "Tide", route: "/templates/auth/sign-in/" },
	{ id: "relay", noun: "support inbox", name: "Relay", route: "/templates/relay/" },
	{ id: "torra", noun: "back office", name: "Torra", route: "/templates/app/products/" },
	{ id: "mesa", noun: "table planner", name: "Mesa", route: "/templates/mesa/" },
] as const;

/** Shown further down as pictures. */
const EXAMPLES = [
	{
		id: "folio",
		name: "Folio",
		what: "One-page sites for freelancers",
		route: "/templates/auth/sign-up/",
	},
	{
		id: "rove",
		name: "Rove",
		what: "Shared e-bikes, before the launch",
		route: "/templates/auth/sign-in-map/",
	},
	{
		id: "torra",
		name: "Torra",
		what: "A coffee roaster, on a working day",
		route: "/templates/app/dashboard/",
	},
] as const;

export interface HomeExample {
	id: WorldId;
	name: string;
	what: string;
	route: string;
	color: string;
}

/** The home page shows these at a phone size too. */
export const HOME_ROUTES: string[] = [...PRODUCTS, ...EXAMPLES].map((p) => p.route);

/** The brand colour of a product. One that lost its theme or its page in the gallery, where the picture comes from, fails the build. */
function colorOf(
	{ id, route }: { id: string; route: string },
	themes: Record<string, ThemeOptions>
) {
	const color = themes[id]?.presets?.[0]?.color;
	if (!color || !ITEMS.some((i) => i.route === route))
		throw new Error(`${id}: no theme colour or no gallery entry for ${route}`);
	return color;
}

/** `themes` holds the `theme` export of each product, by id. */
export const homeProducts = (themes: Record<string, ThemeOptions>): HomeProduct[] =>
	PRODUCTS.map((p) => ({ ...p, color: colorOf(p, themes) }));

export const homeExamples = (themes: Record<string, ThemeOptions>): HomeExample[] =>
	EXAMPLES.map((e) => ({ ...e, color: colorOf(e, themes) }));
