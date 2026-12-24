/**
 * `interaction-shift` (#2827): `cls` watches the load, and the browser forgives whatever moves in the half second after
 * a press, which is exactly a navigation or an opening. This presses the safe triggers (links of a `nav`, tabs,
 * disclosures and popup buttons) and compares where the header, the navigation and `<main>` are before and after.
 * Opening a layer must not move the scroll position or the width of the page either. Never a submit button, a control
 * in a form or one that deletes (`tap-guard`).
 *
 * The in-page step is one function (`page.evaluate` ships only its source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";
import { settle } from "./rest.js";
import { guardInPage } from "./tap-guard.js";

type Run = <A, R>(fn: (arg: A) => R, arg?: A) => Promise<R>;
type Op = "list" | "press" | "compare" | "undo";

export function shiftInPage([op, i]: [Op, number]): number | boolean | Finding[] {
	type Box = { x: number; y: number };
	type State = { boxes: Map<Element, Box>; scroll: number; width: number; path: string };
	const w = window as unknown as { __caShift?: State; __caSel: (e: Element) => string };
	const shown = (e: Element) => {
		const r = e.getBoundingClientRect();
		return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
	};
	const measure = (): State => ({
		boxes: new Map(
			[...document.querySelectorAll("header,nav,main,[role=banner],[role=navigation],[role=main]")]
				.filter(shown)
				.map((e) => {
					const r = e.getBoundingClientRect();
					return [e, { x: r.left + scrollX, y: r.top + scrollY }];
				})
		),
		scroll: scrollY,
		width: document.documentElement.clientWidth,
		path: location.pathname + location.search,
	});
	const LAYER = "[aria-haspopup]:not([aria-haspopup=false])";
	if (op === "list") {
		const TRIGGER = `nav a[href^="/"]:not([target],[download],[aria-current]),[role=tab][aria-selected=false],button[aria-expanded=false],button${LAYER}`;
		const found = [...document.querySelectorAll<HTMLElement>(TRIGGER)].filter(
			(t) =>
				shown(t) &&
				!(t as HTMLButtonElement).disabled &&
				!t.closest("[inert],[data-ca-audit-ignore^=interaction-shift]") &&
				// The guard refuses every link, since a tap on one leaves the page; here leaving it is the point.
				(t.matches("a") || t.getAttribute("data-ca-tap") !== "never")
		);
		found.slice(0, i).forEach((t, n) => t.setAttribute("data-ca-shift", String(n)));
		return Math.min(found.length, i);
	}
	const el = document.querySelector<HTMLElement>(`[data-ca-shift="${i}"]`);
	if (op === "press") {
		if (!el) return false;
		w.__caShift = measure();
		el.click();
		return true;
	}
	const before = w.__caShift;
	if (op === "undo") {
		if (before && before.path !== location.pathname + location.search) history.back();
		else if (el?.getAttribute("role") === "tab") return true;
		else if (el?.getAttribute("aria-expanded") === "true") el.click();
		else
			(document.activeElement ?? document.body).dispatchEvent(
				new KeyboardEvent("keydown", {
					key: "Escape",
					code: "Escape",
					bubbles: true,
					cancelable: true,
				})
			);
		return true;
	}
	if (!before) return [];
	const after = measure();
	const name = (e: Element) =>
		`"${(e.textContent || e.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 30)}"`;
	const by = el ? name(el) : "a link";
	const navigated = before.path !== after.path;
	const out: Finding[] = [];
	for (const [box, was] of before.boxes) {
		const now = after.boxes.get(box);
		// What was pressed and what opened may move; so may what holds the pressed control.
		if (!now || (el && !navigated && box.contains(el))) continue;
		const moved = Math.max(Math.abs(now.x - was.x), Math.abs(now.y - was.y));
		if (moved <= 4) continue;
		out.push({
			detector: "interaction-shift",
			severity: "error",
			message: `<${box.tagName.toLowerCase()}> moved ${Math.round(moved)}px after pressing ${by}`,
			selector: w.__caSel(box),
		});
	}
	if (!navigated && el?.matches(LAYER)) {
		const lost = before.width !== after.width;
		if (lost || Math.abs(before.scroll - after.scroll) > 4)
			out.push({
				detector: "interaction-shift",
				severity: "error",
				message: lost
					? `opening ${by} changed the page width by ${Math.abs(after.width - before.width)}px: keep the scrollbar's place (\`scrollbar-gutter: stable\`)`
					: `opening ${by} scrolled the page from ${Math.round(before.scroll)} to ${Math.round(after.scroll)}px`,
				selector: w.__caSel(el),
			});
	}
	return out;
}

/** How many triggers are pressed at most. */
const MAX = 8;

/** Presses the safe triggers, one at a time, and puts the page back. */
export async function act(run: Run): Promise<Finding[]> {
	const step = <R>(op: Op, i: number) => run(shiftInPage, [op, i] as [Op, number]) as Promise<R>;
	const out: Finding[] = [];
	await run(guardInPage);
	const n = await step<number>("list", MAX);
	try {
		for (let i = 0; i < n; i++) {
			if (!(await step<boolean>("press", i))) continue;
			await run(settle);
			out.push(...(await step<Finding[]>("compare", i)));
			await step("undo", i);
			await run(settle);
		}
	} catch (e) {
		// A link that loads a new document ends the script of this one: what was measured stands.
		if (!/context was destroyed|navigation/i.test(String(e))) throw e;
	}
	return out;
}
