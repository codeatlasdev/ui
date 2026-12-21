import type { ActionReturn } from "svelte/action";
import { type Attachment, fromAction } from "svelte/attachments";
import { canMove, easing, ms } from "./time.js";

/**
 * Flashes the element for 1.2 s each time the value changes, to say "this just updated" on a live
 * dashboard. The first value and `undefined` (no data yet) never flash; with reduced motion nothing
 * does. The tint is `--ca-live-flash-color` (default: the brand at 30%); `data-ca-flash` marks the element while it plays.
 * It takes a getter, so it sees each change instead of attaching again.
 * @example `<td {@attach liveFlash(() => row.total)}>{row.total}</td>`
 */
export function liveFlash(value: () => unknown): Attachment<HTMLElement>;
export function liveFlash(node: HTMLElement, value?: unknown): ActionReturn<unknown>;
export function liveFlash(first: HTMLElement | (() => unknown), value?: unknown) {
	return typeof first === "function" ? fromAction(flash, first) : flash(first, value);
}

function flash(node: HTMLElement, value?: unknown): ActionReturn<unknown> {
	let prev = value;
	let anim: Animation | undefined;
	return {
		update(next?: unknown) {
			const before = prev;
			prev = next;
			if (Object.is(before, next) || before === undefined || next === undefined) return;
			if (!canMove(node)) return;
			const duration = ms(node, "calc(1200ms * var(--ca-motion-scale))");
			if (duration <= 0) return;
			anim?.cancel();
			node.setAttribute("data-ca-flash", "");
			const a = node.animate(
				[
					{
						backgroundColor:
							"var(--ca-live-flash-color, color-mix(in oklab, var(--ca-brand-main) 30%, transparent))",
					},
					{ backgroundColor: "transparent" },
				],
				{ duration, easing: easing(node, "var(--ca-ease-decelerate)") }
			);
			anim = a;
			a.onfinish = a.oncancel = () => {
				if (anim === a) node.removeAttribute("data-ca-flash");
			};
		},
		destroy() {
			anim?.cancel();
		},
	};
}
