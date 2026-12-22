import type { ScreenAction, ScreenDecision, ScreenKind } from "./Screen.svelte";

/** Screens that ask for an answer. Their first secondary is the other answer (Cancel, Back, Decline): it stays beside the primary. */
const ANSWERS: ReadonlySet<string> = new Set<ScreenKind>(["form", "wizard", "focus"]);

/** The first secondary of a screen that asks for an answer. */
export const otherAnswer = (kind: string, secondary: ScreenAction[]): ScreenAction | undefined =>
	ANSWERS.has(kind) ? secondary[0] : undefined;

/**
 * Two things at most beside a title on a phone: the actions as icon buttons when every one has an icon and there is
 * room for all, else the first icon and the menu. An action with no icon is only ever read in the menu.
 */
export function inBar(secondary: ScreenAction[], menu: boolean) {
	const fit = secondary.length + (menu ? 1 : 0) <= 2 && secondary.every((a) => a.icon);
	const icons = fit ? secondary : secondary.filter((a) => a.icon).slice(0, 1);
	return { icons, menu: secondary.filter((a) => !icons.includes(a)) };
}

export interface Placed {
	auth: boolean;
	primary?: ScreenAction;
	secondary: ScreenAction[];
	destructive: ScreenAction[];
	/** The primary, and the other answer with it, are in the bar at the bottom. */
	bottom: boolean;
	beside?: ScreenAction;
	/** Set while the shell's bar holds the rest. */
	bar?: ReturnType<typeof inBar>;
	/** Ids of the secondaries the header had no room for. */
	moved: ReadonlySet<string | undefined>;
}

/** Where each action went and why, in the order a person meets them. */
export function decide(p: Placed): ScreenDecision[] {
	const narrow = "narrow-viewport" as const;
	const of = (a: ScreenAction): ScreenDecision => {
		if (p.auth) return { action: a.id, placement: "body", reason: "fits" };
		if (p.bottom && a === p.beside) return { action: a.id, placement: "bottom", reason: narrow };
		if (p.bar)
			return {
				action: a.id,
				placement: p.bar.icons.includes(a) ? "bar" : "overflow",
				reason: narrow,
			};
		return p.moved.has(a.id)
			? { action: a.id, placement: "overflow", reason: "container-width" }
			: { action: a.id, placement: "header", reason: "fits" };
	};
	const out: ScreenDecision[] = [];
	if (p.primary)
		out.push({
			action: p.primary.id,
			placement: p.auth ? "body" : p.bottom ? "bottom" : "header",
			reason: p.bottom ? narrow : "primary",
		});
	out.push(...p.secondary.map(of));
	if (!p.auth)
		for (const a of p.destructive)
			out.push({ action: a.id, placement: "overflow", reason: "destructive" });
	return out;
}
