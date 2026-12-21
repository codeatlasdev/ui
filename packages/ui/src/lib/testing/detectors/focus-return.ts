/**
 * `focus-return` (#1850): a popover, menu, sheet or dialog opened from a button and closed with Escape must leave
 * focus on that button (WCAG 2.4.3; the dialog pattern of the ARIA guide). A history-backed overlay whose close
 * runs a navigation that resets focus drops it on `<body>` instead (#1844), and nothing that only reads the page
 * sees it.
 *
 * Each trigger (a button with `aria-haspopup`, or `aria-expanded` and `aria-controls`, closed now; at most
 * `focusReturnMax`) is focused and pressed with Enter; when something opened (its `aria-expanded` turned true, or
 * a menu, listbox, dialog or popover appeared), Escape is pressed and, once the popup is closed, focus must be the
 * trigger again. What Escape does not close (a disclosure) is closed again and skipped. A Playwright page presses
 * the real keys; in this window Enter is a click and Escape a `keydown` event on the focused element.
 */
import type { Finding, PlaywrightPageLike } from "../detectors.js";
import { settle } from "./rest.js";

type Run = <A, R>(fn: (arg: A) => R, arg?: A) => Promise<R>;
type Op = "list" | "focus" | "enter" | "esc" | "opened" | "check" | "clean";

/** Every in-page step, one function so `page.evaluate` ships it whole. */
export function focusReturnInPage([op, i]: [Op, number]): number | boolean | Finding | null {
	type S = { before: Element[]; x: number; y: number };
	const w = window as unknown as { __caFR?: S; __caSel: (e: Element) => string };
	const shown = (e: Element) => {
		const r = e.getBoundingClientRect();
		const cs = getComputedStyle(e);
		return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
	};
	const POPUP =
		"[role=menu],[role=listbox],[role=dialog],[role=alertdialog],dialog[open],[popover]";
	const popups = () =>
		[...document.querySelectorAll(POPUP)].filter(
			(p) => shown(p) && (!p.matches("[popover]") || p.matches(":popover-open"))
		);
	const el = document.querySelector<HTMLElement>(`[data-ca-fr="${i}"]`);
	const open = () =>
		el?.getAttribute("aria-expanded") === "true" ||
		popups().some((p) => !w.__caFR?.before.includes(p));
	const name = (e: Element) => {
		const t = (e.textContent ?? "").trim().replace(/\s+/g, " ") || e.getAttribute("aria-label");
		return `<${e.tagName.toLowerCase()}>${t ? ` "${t.slice(0, 30)}"` : ""}`;
	};
	if (op === "list") {
		w.__caFR = { before: [], x: scrollX, y: scrollY };
		const TRIGGER =
			"button[aria-haspopup]:not([aria-haspopup=false]),[role=button][aria-haspopup]:not([aria-haspopup=false]),button[aria-expanded][aria-controls],[role=button][aria-expanded][aria-controls]";
		const found = [...document.querySelectorAll<HTMLElement>(TRIGGER)].filter(
			(t) =>
				shown(t) &&
				t.getAttribute("aria-expanded") !== "true" &&
				!(t as HTMLButtonElement).disabled &&
				!t.closest("[inert],[aria-hidden=true]") &&
				!((t as HTMLButtonElement).form && (t as HTMLButtonElement).type === "submit")
		);
		found.slice(0, i).forEach((t, n) => t.setAttribute("data-ca-fr", String(n)));
		return Math.min(found.length, i);
	}
	if (op === "clean") {
		for (const t of document.querySelectorAll("[data-ca-fr]")) t.removeAttribute("data-ca-fr");
		(document.activeElement as HTMLElement | null)?.blur();
		if (w.__caFR) scrollTo(w.__caFR.x, w.__caFR.y);
		delete w.__caFR;
		return null;
	}
	if (!el || !w.__caFR) return null;
	if (op === "focus") {
		w.__caFR.before = popups();
		el.focus();
		return document.activeElement === el;
	}
	if (op === "enter") el.click();
	if (op === "esc")
		(document.activeElement ?? document.body).dispatchEvent(
			new KeyboardEvent("keydown", {
				key: "Escape",
				code: "Escape",
				bubbles: true,
				cancelable: true,
			})
		);
	if (op === "opened") return open();
	if (op !== "check") return null;
	if (open()) {
		// Escape did not close it (a disclosure, an overlay that ignores the key): close it again and skip.
		for (const p of popups()) if (!w.__caFR.before.includes(p)) (p as HTMLDialogElement).close?.();
		for (const p of document.querySelectorAll(":popover-open"))
			if (!w.__caFR.before.includes(p)) (p as HTMLElement).hidePopover();
		if (el.getAttribute("aria-expanded") === "true") el.click();
		return null;
	}
	const now = document.activeElement;
	if (now && (now === el || el.contains(now))) return null;
	const r = el.getBoundingClientRect();
	return {
		detector: "focus-return",
		severity: "error",
		message: `Escape closed the popup of ${name(el)} and focus went to ${!now || now === document.body ? "<body>" : name(now)}, not back to it`,
		rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
		selector: w.__caSel(el),
	};
}

/** Opens and closes every popup trigger of the page with the keyboard and reports where focus went. */
export async function focusReturn(
	run: Run,
	page: PlaywrightPageLike | null,
	max: number
): Promise<Finding[]> {
	const step = (op: Op, i: number) => run(focusReturnInPage, [op, i] as [Op, number]);
	const out: Finding[] = [];
	const n = (await step("list", max)) as number;
	try {
		for (let i = 0; i < n; i++) {
			if (!(await step("focus", i))) continue;
			if (page) await page.keyboard.press("Enter");
			else await step("enter", i);
			await run(settle);
			if (!(await step("opened", i))) continue;
			if (page) await page.keyboard.press("Escape");
			else await step("esc", i);
			await run(settle);
			const f = (await step("check", i)) as Finding | null;
			if (f) out.push(f);
			await run(settle);
		}
	} finally {
		await step("clean", 0);
	}
	return out;
}
