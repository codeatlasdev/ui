/**
 * `calm-colour` (#2584): colour that carries no meaning. Tinted blocks, a box that says one thing three times, an
 * alert used as a layout, too many hues and the same tinted square beside every label. Opt-in: a taste check with
 * thresholds, for the person who asked for a calm screen. From 900 px up; charts, pictures and badges do not count.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function inPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const out: Finding[] = [];
	if (innerWidth < 900) return out;
	const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	/** `[chroma, hue, alpha]` in OKLab, whatever notation the colour is in: a canvas reads them all. */
	const read = (css: string): [number, number, number] => {
		let [r, g, b, a] = [0, 0, 0, 0];
		const plain = /^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?/.exec(css);
		if (plain) [r, g, b, a] = [+plain[1], +plain[2], +plain[3], +(plain[4] ?? 1)];
		else if (ctx && css) {
			ctx.clearRect(0, 0, 1, 1);
			ctx.fillStyle = css;
			ctx.fillRect(0, 0, 1, 1);
			const [x, y, z, t] = ctx.getImageData(0, 0, 1, 1).data;
			[r, g, b, a] = [x, y, z, t / 255];
		}
		const lin = (c: number) => (c <= 10.31 ? c / 3294.6 : ((c / 255 + 0.055) / 1.055) ** 2.4);
		const [R, G, B] = [lin(r), lin(g), lin(b)];
		const l = Math.cbrt(0.4122 * R + 0.5363 * G + 0.0514 * B);
		const m = Math.cbrt(0.2119 * R + 0.6807 * G + 0.1074 * B);
		const s = Math.cbrt(0.0883 * R + 0.2817 * G + 0.63 * B);
		const A = 1.978 * l - 2.4286 * m + 0.4506 * s;
		const Bb = 0.0259 * l + 0.7828 * m - 0.8087 * s;
		return [Math.hypot(A, Bb), ((Math.atan2(Bb, A) * 180) / Math.PI + 360) % 360, a];
	};
	const FREE =
		"svg,canvas,img,video,picture,iframe,.ca-badge,.ca-status-chip,.ca-chip,[data-ca-chart],[data-ca-chart-state],[data-ca-audit-ignore]";
	const all = [...document.body.querySelectorAll("*")].filter(
		(el) => !el.closest(FREE) && w.__caSeen(el)
	);
	const add = (rule: string, el: Element, message: string) => {
		const r = el.getBoundingClientRect();
		out.push({
			detector: "calm-colour",
			rule,
			severity: "warn",
			message,
			selector: w.__caSel(el),
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
		});
	};
	const own = (el: Element) =>
		[...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue?.trim());
	const hues = new Map<number, Element>();
	const blocks: Element[] = [];
	const tiles = new Map<string, Element[]>();
	for (const el of all) {
		const cs = getComputedStyle(el);
		const [bgC, bgH, bgA] = read(cs.backgroundColor);
		const filled = bgA >= 0.05 && bgC * bgA >= 0.012;
		const r = el.getBoundingClientRect();
		if (bgA > 0.5 && bgC >= 0.05) hues.set(Math.round(bgH / 30) % 12, el);
		const [fgC, fgH] = own(el) ? read(cs.color) : [0, 0];
		if (fgC >= 0.05) hues.set(Math.round(fgH / 30) % 12, el);
		if (
			filled &&
			r.width * r.height > 40_000 &&
			el !== document.body &&
			!blocks.some((b) => b.contains(el))
		)
			blocks.push(el);
		const stripe = Number.parseFloat(cs.borderInlineStartWidth || cs.borderLeftWidth) || 0;
		if (
			filled &&
			stripe >= 3 &&
			read(cs.borderInlineStartColor || cs.borderLeftColor)[0] >= 0.05 &&
			fgC >= 0.05
		)
			add(
				"calm-colour-triple-signal",
				el,
				"a stripe, a tinted fill and coloured text on one element say one thing three times: keep one, with an icon"
			);
		if (filled && r.width >= 24 && r.width <= 56 && Math.abs(r.width - r.height) <= 2) {
			const icon =
				el.children.length === 1 && el.firstElementChild?.matches("svg,i,img") && !own(el);
			if (icon && el.parentElement?.textContent?.trim()) {
				const key = cs.backgroundColor;
				tiles.set(key, [...(tiles.get(key) ?? []), el]);
			}
		}
	}
	if (blocks.length > 2)
		add(
			"calm-colour-tinted-surfaces",
			blocks[2] as Element,
			`${blocks.length} large tinted blocks on one screen: a Card on paper with a PropertyList carries a summary, colour is for what needs attention`
		);
	// One colour on three tiles names no kind.
	for (const same of tiles.values())
		if (same.length >= 3)
			add(
				"calm-colour-decorative-tile",
				same[0] as Element,
				`${same.length} icons in squares of the same tint beside labels carry no meaning: drop the square, or give each kind its own tone (catTones)`
			);
	for (const el of document.querySelectorAll("[role=alert],.ca-alert")) {
		if (!w.__caSeen(el)) continue;
		const figures = (el.textContent?.match(/\d+(?:[.,]\d+)*/g) ?? []).length;
		if (el.querySelector("h1,h2,h3,h4,h5,h6,ul,ol,table,dl") || figures >= 2)
			add(
				"calm-colour-alert-as-layout",
				el,
				"an Alert that holds a heading, a list, a table or figures is a layout: use a Card with a PropertyList"
			);
	}
	if (hues.size > 3)
		add(
			"calm-colour-hue-count",
			[...hues.values()][3] as Element,
			`${hues.size} hues outside charts, pictures and status badges (at most 3)`
		);
	return out;
}
