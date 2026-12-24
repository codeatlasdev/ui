import type { Finding } from "../detectors.js";
import type { PageHelpers } from "./visible.js";

/**
 * Part of `truncated-with-room` (#2613): an empty textarea whose placeholder wraps past its last line shows half
 * of it. Self-contained: it is serialised into the page.
 */
export function placeholderCutInPage(): Finding[] {
	const { __caSel: sel, __caVisible: visible } = window as unknown as PageHelpers;
	const out: Finding[] = [];
	const px = (v: string) => parseFloat(v) || 0;
	for (const area of document.querySelectorAll("textarea")) {
		const cs = getComputedStyle(area);
		if (area.value || !area.placeholder || cs.whiteSpace === "nowrap" || !visible(area)) continue;
		const ctx = document.createElement("canvas").getContext("2d");
		const wide = area.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
		const line = px(cs.lineHeight) || px(cs.fontSize) * 1.2;
		if (!ctx || wide <= 0 || line <= 0) continue;
		ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
		const needs = Math.ceil(ctx.measureText(area.placeholder).width / wide);
		const has = Math.floor(
			(area.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom) + 1) / line
		);
		if (needs <= has) continue;
		const r = area.getBoundingClientRect();
		out.push({
			detector: "truncated-with-room",
			severity: "error",
			message: `the placeholder needs ${needs} lines and the field has ${has}`,
			rect: {
				x: r.left + window.scrollX,
				y: r.top + window.scrollY,
				width: r.width,
				height: r.height,
			},
			selector: sel(area),
		});
	}
	return out;
}
