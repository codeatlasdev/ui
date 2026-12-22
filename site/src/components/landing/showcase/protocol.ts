// What the home page and the running app in its frames tell each other (#2311). The first state is in the address, so
// the app opens on it; later ones are same-origin messages. Nothing touches localStorage: the visitor's theme stays.
export const SCREENS = [
	{ id: "dashboard", label: "Dashboard", path: "/month/" },
	{ id: "list", label: "List", path: "/deals/" },
	{ id: "board", label: "Board", path: "/pipeline/" },
	{ id: "record", label: "Record", path: "/deals/acme/" },
	{ id: "form", label: "Form", path: "/deals/edit/" },
	{ id: "settings", label: "Settings", path: "/settings/" },
] as const;
export type ShowcaseScreen = (typeof SCREENS)[number]["id"];

/** Design styles the app can wear, and the palette each one starts with. */
export const LOOKS = [
	{ id: "default", label: "Default", preset: "amber" },
	{ id: "swiss", label: "Swiss", preset: "crimson" },
	{ id: "editorial", label: "Editorial", preset: "slate" },
	{ id: "brutalism", label: "Brutalism", preset: "amber" },
	{ id: "glassmorphism", label: "Glass", preset: "violet" },
	{ id: "terminal", label: "Terminal", preset: "emerald" },
] as const;
export type ShowcaseLook = (typeof LOOKS)[number]["id"];

export interface ShowcaseState {
	screen: ShowcaseScreen;
	look: ShowcaseLook;
	/** A built-in palette. */
	preset: string;
	scheme: "light" | "dark";
}
export const SHOWCASE_START: ShowcaseState = {
	screen: "dashboard",
	look: "default",
	preset: "amber",
	scheme: "dark",
};
export const SHOWCASE_ROUTE = "/landing-embed/app/";

const isOf = <T extends { id: string }>(list: readonly T[], id: unknown): id is T["id"] =>
	list.some((x) => x.id === id);

/** A state from anything: what it does not know keeps the start's value. */
function sane(raw: Record<string, unknown>): ShowcaseState {
	return {
		screen: isOf(SCREENS, raw.screen) ? raw.screen : SHOWCASE_START.screen,
		look: isOf(LOOKS, raw.look) ? raw.look : SHOWCASE_START.look,
		preset:
			typeof raw.preset === "string" && /^[a-z]{2,16}$/.test(raw.preset)
				? raw.preset
				: SHOWCASE_START.preset,
		scheme: raw.scheme === "light" || raw.scheme === "dark" ? raw.scheme : SHOWCASE_START.scheme,
	};
}

export const readShowcase = (search: string): ShowcaseState =>
	sane(Object.fromEntries(new URLSearchParams(search)));

export const showcaseUrl = (state: ShowcaseState): string =>
	`${SHOWCASE_ROUTE}?${new URLSearchParams({ ...state })}`;

type Message =
	| {
			type: "ca-showcase:state";
			state: ShowcaseState;
			/** Only the look changes: the app stays on its screen. */ stay?: boolean;
	  }
	| { type: "ca-showcase:ready" }
	| { type: "ca-showcase:screen"; screen: ShowcaseScreen };

/** The message of an event from this site, `null` for anything else. */
export function showcaseMessage(e: MessageEvent): Message | null {
	const data = e.data as Record<string, unknown> | null;
	if (e.origin !== location.origin || !data || typeof data !== "object") return null;
	if (data.type === "ca-showcase:ready") return { type: "ca-showcase:ready" };
	if (data.type === "ca-showcase:state")
		return {
			type: "ca-showcase:state",
			state: sane({ ...(data.state as object) }),
			stay: data.stay === true,
		};
	if (data.type === "ca-showcase:screen" && isOf(SCREENS, data.screen))
		return { type: "ca-showcase:screen", screen: data.screen };
	return null;
}

export const send = (to: Window | null | undefined, message: Message): void =>
	to?.postMessage(message, location.origin);
