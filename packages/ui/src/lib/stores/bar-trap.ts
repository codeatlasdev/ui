import { DEV } from "esm-env";
import { devWarn } from "../utils/dev-warn.js";

// ─── A fixed bar trapped by an ancestor (#1846) ──────────────────────────────────────────────────────
// `transform`, `filter`, `perspective`, `backdrop-filter`, `contain: paint|layout` and `view-transition-name` on an
// ancestor make it a stacking context: the bar's `z-index` counts only inside it, so a fixed box outside (a
// decorative band) can paint over the bar's labels. All but `view-transition-name` also make it the bar's
// containing block, so the bar is fixed to that box, not to the screen. Dev builds warn once.

/** The first ancestor of `el` that traps a fixed bar, and the property that does it; `null` when none. */
export function trappedBy(el: Element): { ancestor: Element; property: string } | null {
	for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
		const s = getComputedStyle(a);
		const set = (p: string) =>
			!["", "none", "normal", "auto"].includes(s.getPropertyValue(p).trim());
		const property =
			["transform", "filter", "perspective", "backdrop-filter", "view-transition-name"].find(set) ??
			(/paint|layout|strict|content/.test(s.getPropertyValue("contain")) ? "contain" : undefined);
		if (property) return { ancestor: a, property };
	}
	return null;
}

/** Warns, in a dev build, when `el` is a fixed bar inside an ancestor that traps it. */
export function warnTrappedBar(el: HTMLElement): void {
	if (!DEV || getComputedStyle(el).position !== "fixed") return;
	const trap = trappedBy(el);
	if (!trap) return;
	const bar = el.classList[0] ?? el.localName;
	const host = `<${trap.ancestor.localName}${trap.ancestor.id ? `#${trap.ancestor.id}` : ""}>`;
	devWarn(
		`fixed-bar-trapped:${bar}`,
		`.${bar} is position: fixed inside ${host}, which sets ${trap.property}: its z-index counts only inside that element, so a fixed box elsewhere can paint over it. Render the bar outside ${host}.`
	);
}
