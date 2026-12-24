// Where a visit to /gallery/ starts when its address or its history entry asks for somewhere else than the top: a link
// to one example, a search, or Back from a demo. The page is built without knowing which, so a script in its head hides
// it until the gallery is there (`waitScript`), and Gallery.svelte moves and shows it (`arrive`).
import { GALLERY_DATA, PAGE } from "./gallery-card.ts";

/** The card that was opened, how far from the top of the window it was, and which cards were on screen. */
export interface Place {
	card: string;
	top: number;
	from: number;
	count: number;
}

/** `#012` or `#page-crm`: a link to one card. */
export const HASH_CARD = /^#(\d{3,4}|page-[a-z0-9-]+)$/;

export function keepPlace(card: HTMLElement, from: number, count: number) {
	const place: Place = { card: card.id, top: card.getBoundingClientRect().top, from, count };
	history.replaceState({ ...history.state, gxPlace: place }, "");
}

export const keptPlace = (): Place | undefined => history.state?.gxPlace;

export function returnTo(place: Place) {
	const card = document.getElementById(place.card);
	if (card)
		window.scrollBy({ top: card.getBoundingClientRect().top - place.top, behavior: "instant" });
}

/** The page is where it should be: show it, and forget the place so that a reload is a plain reload. */
export function arrive() {
	delete document.documentElement.dataset.gxWait;
	history.scrollRestoration = "auto";
	if (!keptPlace()) return;
	const { gxPlace, ...state } = history.state;
	history.replaceState(state, "");
}

/** Runs alone in the head of the page: it can use nothing but its arguments. */
function wait(params: string[], card: RegExp, data: string, page: number) {
	const back: Place | undefined = history.state?.gxPlace;
	const search = new URLSearchParams(location.search);
	const asked = location.hash ? card.test(location.hash) : params.some((name) => search.get(name));
	if (!back && !asked) return;
	document.documentElement.dataset.gxWait = "";
	// The browser would move first, on a page that does not have the card yet.
	if (back) history.scrollRestoration = "manual";
	if (back && !back.from && back.count <= page) return;
	const file = document.createElement("link");
	Object.assign(file, { rel: "preload", as: "fetch", href: data, crossOrigin: "anonymous" });
	document.head.append(file);
}

export const waitScript = (facets: readonly string[]) =>
	`(${wait})(${JSON.stringify(["pick", "q", "group", ...facets])},${HASH_CARD},${JSON.stringify(GALLERY_DATA)},${PAGE})`;
