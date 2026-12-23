/**
 * `contrast-text` (#2416): every visible text against what is painted behind it, 4.5:1, or 3:1 when large (24px, or
 * 18.66px bold). Text over a picture, a gradient or a backdrop blur is not guessed: its count is kept in
 * `window.__caUnmeasured` for the report. Disabled controls, hidden content and visually hidden text are not judged.
 *
 * It runs in the page after `installBackdrop`, and uses nothing from outside.
 */
import type { Finding } from "../detectors.js";
import { type Contrast, installBackdrop, type Rgb } from "./contrast-backdrop.js";

export const setup = installBackdrop;

export function craftInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caContrast?: Contrast;
		__caUnmeasured?: number;
	};
	const judge = w.__caContrast;
	if (!judge) return [];
	const OFF = ':disabled,[aria-disabled="true"],[data-disabled]:not([data-disabled="false"])';
	const off = new Set(
		[...document.querySelectorAll(OFF)].flatMap(
			(el) => el.getAttribute("aria-labelledby")?.split(/\s+/) ?? []
		)
	);
	const disabled = (el: Element) => {
		const label = el.closest("label");
		if (label && (label.control?.matches(OFF) || label.querySelector(OFF))) return true;
		return !!el.closest(OFF) || off.has(el.closest("[id]")?.id ?? "");
	};
	const hidden = new Map<Element, boolean>();
	const gone = (el: Element): boolean => {
		let h = hidden.get(el);
		if (h !== undefined) return h;
		const s = getComputedStyle(el);
		const r = el.getBoundingClientRect();
		h =
			s.display === "none" ||
			s.opacity === "0" ||
			/^inset\((50|100)%/.test(s.clipPath) ||
			el.matches('[hidden],[aria-hidden="true"],[inert]') ||
			(r.width <= 1 && r.height <= 1 && !!s.overflow && s.overflow !== "visible") ||
			(!!el.parentElement && el.parentElement !== document.body && gone(el.parentElement));
		hidden.set(el, h);
		return h;
	};
	const clips = new Map<Element, DOMRect | null>();
	const clip = (el: Element) => {
		let b = clips.get(el);
		if (b === undefined) {
			const o = getComputedStyle(el).overflow;
			b = !o || o === "visible" ? null : el.getBoundingClientRect();
			clips.set(el, b);
		}
		return b;
	};
	/** Scrolled or clipped out of its own scroller, or past a side of the page. */
	const away = (el: Element, r: DOMRect) => {
		if (r.right <= 0 || r.left >= Math.max(document.documentElement.scrollWidth, innerWidth))
			return r.width > 0;
		for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
			const b = clip(p);
			if (b && (r.right <= b.left || r.left >= b.right || r.bottom <= b.top || r.top >= b.bottom))
				return true;
		}
		return false;
	};
	const lum = (c: Rgb) => {
		const [r, g, b] = c.map((v) => {
			const s = v / 255;
			return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const hex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
	const marks: Element[] = [...document.querySelectorAll("[data-ca-audit-ignore]")];
	const found = new Map<string, { finding: Finding; more: number }>();
	let unmeasured = 0;
	const check = (el: Element, pseudo: string | null, sample: string) => {
		const own = getComputedStyle(el);
		if (own.visibility === "hidden" || own.visibility === "collapse") return;
		if (gone(el) || disabled(el)) return;
		const r = el.getBoundingClientRect();
		if (away(el, r)) return;
		const ink = pseudo ? getComputedStyle(el, pseudo) : own;
		const color =
			el instanceof SVGElement
				? ink.fill
				: ink.getPropertyValue("-webkit-text-fill-color") || ink.color;
		const seen = judge(el, color, pseudo ? Number(ink.opacity || 1) : 1, r);
		if (seen === "unmeasured") unmeasured++;
		if (!seen || seen === "unmeasured") return;
		const size = Number.parseFloat(own.fontSize) || 16;
		const need = size >= 24 || (size >= 18.66 && Number(own.fontWeight) >= 700) ? 3 : 4.5;
		const [a, b] = [lum(seen.fg), lum(seen.bg)];
		const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
		if (ratio >= need) return;
		const pair = `${hex(seen.fg)} on ${hex(seen.bg)}`;
		const mark = marks.findIndex((m) => m.contains(el));
		const key = `${pair}|${need}|${el.tagName}.${el.getAttribute("class")}|${mark}`;
		const same = found.get(key);
		if (same) return void same.more++;
		const text = sample.length > 40 ? `${sample.slice(0, 40)}…` : sample;
		found.set(key, {
			more: 0,
			finding: {
				detector: "contrast-text",
				severity: "error",
				message: `${pseudo ? "placeholder " : ""}"${text}" is ${(Math.floor(ratio * 100) / 100).toFixed(2)}:1, under ${need}:1 (${pair})`,
				rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
				selector: w.__caSel(el),
			},
		});
	};
	const texts = new Map<Element, string>();
	const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	for (let n = walk.nextNode(); n; n = walk.nextNode()) {
		const el = n.parentElement as Element;
		const t = n.nodeValue?.replace(/\s+/g, " ").trim();
		if (t && !el.matches("script,style,noscript,option,optgroup,textarea,title,desc"))
			texts.set(el, `${texts.get(el) ?? ""} ${t}`.trim());
	}
	for (const [el, t] of texts) check(el, null, t);
	for (const el of document.querySelectorAll<HTMLInputElement>(
		"input[placeholder],textarea[placeholder]"
	))
		if (el.placeholder.trim() && !el.value) check(el, "::placeholder", el.placeholder);
	w.__caUnmeasured = unmeasured;
	return [...found.values()].map(({ finding, more }) =>
		more ? { ...finding, message: `${finding.message}, and ${more} more like it` } : finding
	);
}
