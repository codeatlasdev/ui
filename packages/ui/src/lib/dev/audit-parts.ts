/**
 * The pieces of the audit overlay: one finding (its row, the registry's check, why and fix, where it is written,
 * and the outline drawn over the element while the row is hovered or focused) and the corner switch.
 */
import type { RuleFinding } from "../rules/index.js";

/** "1 error", "2 warnings". */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The verdict of a run: "1 error, 0 warnings" or "no findings" (the pill, the panel and the copied block). */
export function verdict(findings: readonly RuleFinding[]): string {
	const errors = findings.filter((f) => f.severity === "error").length;
	return findings.length
		? `${plural(errors, "error")}, ${plural(findings.length - errors, "warning")}`
		: "no findings";
}

/** The element a finding's selector names, when it is still on the page. */
export function locate(selector: string | undefined): Element | null {
	if (!selector) return null;
	try {
		return document.querySelector(selector);
	} catch {
		return null;
	}
}

type Child = Node | string | null | false;
/** An element with attributes and children: the overlay is built without a framework. */
export function h<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	props: Record<string, string> = {},
	...children: Child[]
): HTMLElementTagNameMap[K] {
	const el = document.createElement(tag);
	for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
	for (const c of children) if (c) el.append(c);
	return el;
}

/** Draws `outline` over the element of a finding: the element when it is still there, else its recorded rect. */
export function outlineOf(win: Window, outline: HTMLElement, f: RuleFinding) {
	const r =
		locate(f.selector)?.getBoundingClientRect() ??
		(f.rect && {
			left: (f.rect.x ?? 0) - win.scrollX,
			top: (f.rect.y ?? 0) - win.scrollY,
			width: f.rect.width ?? 0,
			height: f.rect.height ?? 0,
		});
	if (!r || (!r.width && !r.height)) return;
	Object.assign(outline.style, {
		left: `${r.left}px`,
		top: `${r.top}px`,
		width: `${r.width}px`,
		height: `${r.height}px`,
	});
	outline.hidden = false;
}

/** The `<li>` of one finding; `outline` follows hover and keyboard focus. */
export function findingItem(win: Window, outline: HTMLElement, f: RuleFinding): HTMLLIElement {
	const row = h(
		"button",
		{ type: "button", class: "row", title: "Scroll to the element" },
		h("span", { class: "sev", "data-s": f.severity }, f.severity),
		h("strong", {}, f.rule),
		` ${f.measured}`
	);
	row.addEventListener("click", () => {
		locate(f.selector)?.scrollIntoView({
			block: "center",
			behavior: win.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
		});
	});
	const dl = h("dl");
	for (const [k, v] of [
		["Check", f.check],
		["Why", f.why],
		["Fix", f.fix],
	] as const)
		if (v) dl.append(h("dt", {}, k), h("dd", {}, v));
	if (f.source)
		dl.append(
			h("dt", {}, "Source"),
			h("dd", {}, h("code", {}, `${f.source.file}:${f.source.line}:${f.source.column}`))
		);
	else if (f.selector) dl.append(h("dt", {}, "Element"), h("dd", {}, h("code", {}, f.selector)));
	const li = h("li", {}, row, dl);
	const show = () => outlineOf(win, outline, f);
	const hide = () => {
		outline.hidden = true;
	};
	li.addEventListener("mouseenter", show);
	li.addEventListener("focusin", show);
	li.addEventListener("mouseleave", hide);
	li.addEventListener("focusout", hide);
	return li;
}

/** The corner the person moved the overlay to; absent means the right one. */
const SIDE_KEY = "ca-audit-side";

/**
 * The button that moves `aside` to the other bottom corner (an app's FAB or chat button may sit in this one).
 * The choice is kept in `localStorage`; a sandboxed frame or blocked storage just does not keep it.
 */
export function cornerSwitch(win: Window, aside: HTMLElement): HTMLButtonElement {
	const button = h("button", { type: "button", class: "side" });
	const storage = (): Storage | null => {
		try {
			return win.localStorage;
		} catch {
			return null;
		}
	};
	const place = (left: boolean) => {
		if (left) aside.dataset.side = "left";
		else delete aside.dataset.side;
		button.textContent = left ? "Move to the right" : "Move to the left";
	};
	place(storage()?.getItem(SIDE_KEY) === "left");
	button.addEventListener("click", () => {
		const left = aside.dataset.side !== "left";
		place(left);
		if (left) storage()?.setItem(SIDE_KEY, "left");
		else storage()?.removeItem(SIDE_KEY);
	});
	return button;
}
