/**
 * `ua-appearance` (#2240): a control drawn by the browser, not by the app: the gray button with a 2px bevel, the field
 * with a sunken border. It shows when a raw `<button>` or `<input>` sets a radius and a padding and forgets the border or
 * the fill. Read from the computed style, so it does not matter how the page got there.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function uaAppearanceInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	if (matchMedia("(forced-colors: active)").matches) return []; // there the system draws every control
	const BUTTON = "button,input:is([type=button],[type=submit],[type=reset])";
	// The browser's button fill in each control's own scheme, through a typed property of a sheet of our own: no node is
	// added, so no observer of the page wakes up.
	const probe = new CSSStyleSheet();
	probe.replaceSync(
		`@property --ca-x-face{syntax:"<color>";inherits:false;initial-value:transparent}${BUTTON}{--ca-x-face:ButtonFace}`
	);
	const sheets = document.adoptedStyleSheets;
	document.adoptedStyleSheets = [...sheets, probe];
	const out: Finding[] = [];
	for (const el of document.body.querySelectorAll("button,input,select,textarea")) {
		if (/^(hidden|checkbox|radio|range|color|file|image)$/.test((el as HTMLInputElement).type))
			continue;
		const cs = getComputedStyle(el);
		const bevel =
			/outset|inset/.test(cs.borderTopStyle) &&
			Number.parseFloat(cs.borderTopWidth) > 0 &&
			!/(?:\/\s*0|rgba\(.*,\s*0)\)$/.test(cs.borderTopColor);
		const gray = cs.getPropertyValue("--ca-x-face"); // empty on a field
		const face = el.matches(BUTTON) && gray !== "" && cs.backgroundColor === gray;
		if ((!bevel && !face) || !w.__caSeen(el)) continue;
		const r = el.getBoundingClientRect();
		if (r.width < 2 || r.height < 2) continue;
		const what = [
			bevel && `a ${cs.borderTopWidth} ${cs.borderTopStyle} border`,
			face && `the gray button fill (${cs.backgroundColor})`,
		];
		out.push({
			detector: "ua-appearance",
			severity: "error",
			message: `the browser's own look: ${what.filter(Boolean).join(" and ")}`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		});
	}
	document.adoptedStyleSheets = sheets;
	return out;
}
