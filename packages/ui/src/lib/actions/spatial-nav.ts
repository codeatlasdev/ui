import { FOCUSABLE } from "../primitives/selectors.js";
import { attachable } from "./attachable.js";
import { pickNeighbor, type SpatialDirection } from "./spatial-pick.js";

export interface SpatialNavOptions {
	/** What the arrows can land on, inside the element. Default: links, enabled buttons and fields, `[tabindex]` (not -1) and `[data-ca-spatial]`. */
	selector?: string;
	/** Escape, or the remote's Back key. Default `history.back()`. Not called when something already handled the key (`defaultPrevented`), like an open overlay. */
	onback?: (e: KeyboardEvent) => void;
	/** Focus the first item when the element mounts. Default false. */
	autofocus?: boolean;
}

const ITEMS = `${FOCUSABLE},[data-ca-spatial]`;
/** Keys a TV browser sends for Back besides Escape: the standard media key, Tizen and webOS key codes. */
const BACK_CODES = new Set([461, 10009]);

const KEYS: Record<string, SpatialDirection> = {
	ArrowRight: "right",
	ArrowLeft: "left",
	ArrowDown: "down",
	ArrowUp: "up",
};

const visible = (el: HTMLElement) => {
	const r = el.getBoundingClientRect();
	return r.width > 0 && r.height > 0 && !el.closest('[inert], [aria-hidden="true"]');
};

/** A text field keeps its own arrows (caret) until the caret reaches the edge the arrow points to. */
function fieldKeepsKey(el: Element, dir: SpatialDirection): boolean {
	if (el instanceof HTMLTextAreaElement) return true;
	if (el instanceof HTMLElement && el.isContentEditable) return true;
	if (!(el instanceof HTMLInputElement)) return false;
	if (dir === "up" || dir === "down") return false;
	const { selectionStart: s, selectionEnd: e } = el;
	if (s === null || e === null) return false; // checkbox, radio, button: no caret
	return dir === "left" ? s !== 0 || e !== 0 : s !== el.value.length || e !== el.value.length;
}

/**
 * Remote-control navigation for a TV or kiosk screen: the arrows move focus to the nearest item on
 * that side, Enter activates the focused item and Escape (or the remote's Back) calls `onback`.
 * Text fields keep their caret keys until the caret is at the edge. Pair it with `data-ca-scale="tv"`
 * (`@codeatlasdev/ui/styles/tv.css`) for the 10-foot sizes. Keyboard users get it too.
 * @example `<main {@attach spatialNav({ onback: () => goto("/") })}>…</main>`
 */
export const spatialNav = /* @__PURE__ */ attachable<HTMLElement, SpatialNavOptions | undefined>(
	(node, param) => {
		let opts = param ?? {};

		const items = () =>
			[...node.querySelectorAll<HTMLElement>(opts.selector ?? ITEMS)].filter(
				(el) =>
					visible(el) &&
					!el.matches(':disabled, [aria-disabled="true"], [tabindex="-1"]:not([data-ca-spatial])')
			);

		function onKey(e: KeyboardEvent) {
			if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
			const dir = KEYS[e.key];
			const target = e.target instanceof HTMLElement ? e.target : null;
			if (dir) {
				if (target && fieldKeepsKey(target, dir)) return;
				const list = items();
				const from = list.find((el) => el === target || el.contains(target));
				let next: HTMLElement | undefined;
				if (!from) {
					// Focus is on the container or nowhere: the first item in reading order.
					next = list.sort(
						(a, b) =>
							a.getBoundingClientRect().top - b.getBoundingClientRect().top ||
							a.getBoundingClientRect().left - b.getBoundingClientRect().left
					)[0];
				} else {
					const others = list.filter((el) => el !== from);
					const at = pickNeighbor(
						from.getBoundingClientRect(),
						others.map((el) => el.getBoundingClientRect()),
						dir
					);
					next = others[at];
				}
				// At the edge the key still belongs to us: the page must not scroll under a remote.
				e.preventDefault();
				next?.focus();
			} else if (e.key === "Enter") {
				// A button, link or field activates itself; a focusable div or card does not.
				if (
					target &&
					target !== node &&
					!target.matches("a[href], button, input, select, textarea, summary")
				) {
					e.preventDefault();
					target.click();
				}
			} else if (
				e.key === "Escape" ||
				e.key === "BrowserBack" ||
				e.key === "GoBack" ||
				BACK_CODES.has(e.keyCode)
			) {
				e.preventDefault();
				(opts.onback ?? (() => history.back()))(e);
			}
		}

		node.addEventListener("keydown", onKey);
		if (opts.autofocus) items()[0]?.focus();
		return {
			update(next) {
				opts = next ?? {};
			},
			destroy() {
				node.removeEventListener("keydown", onKey);
			},
		};
	}
);
