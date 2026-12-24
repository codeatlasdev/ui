/**
 * `colorless-screen` (#2237): an app screen where nothing but its controls and its statuses has a colour or a picture.
 *
 * One mark is enough to pass: an image, a chart or a video, an icon in a colour, or a coloured box that names something
 * (an avatar, a category badge, an icon tile) or draws data (a bar). A button, a link, a field, a tab, the navigation and a status do not
 * count: they are coloured on every screen. Pages made to be read (an article, a page with a site footer), a page that
 * is still loading, a sign-in or sign-up page and a single short message (an error) are left alone. From 900px up: on a phone the
 * shell takes the page's icon away with its title.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function craftInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const root = document.querySelector("main") ?? document.body;
	const read = "article,.ca-prose,footer,[role=contentinfo],[aria-busy=true]";
	if (innerWidth < 900 || document.querySelector(read) || !document.querySelector("h1")) return [];
	const words = (root.textContent ?? "").trim().split(/\s+/).length;
	const access = document.querySelector("input[type=password]") && !document.querySelector("nav");
	if (words < 25 || access) return [];

	/** Far enough from gray to be seen as a colour: chroma for the OK spaces, the spread of the channels for sRGB. */
	const hued = (color: string) => {
		const [, space = "", body = ""] = /^(\w+)\((.+)\)$/.exec(color) ?? [];
		const [parts = "", alpha = "1"] = body.replace(/^rgba?,|^srgb /, "").split("/");
		const n = parts
			.split(/[\s,]+/)
			.filter(Boolean)
			.map(Number);
		const seen = Number.parseFloat(space === "rgba" ? String(n[3] ?? 1) : alpha);
		if (!(seen > 0.05)) return false;
		if (space === "oklch") return n[1] > 0.04;
		if (space === "oklab") return Math.hypot(n[1], n[2]) > 0.04;
		const spread = Math.max(n[0], n[1], n[2]) - Math.min(n[0], n[1], n[2]);
		return spread > (space === "color" ? 0.15 : 40);
	};
	const control =
		"button,a,input,select,textarea,label,nav,[role=button],[role=tab],[role=link],[role=menuitem],[role=switch],[role=status],[role=alert],[role=progressbar],[class*=status],[class*=trend]";
	for (const el of root.querySelectorAll(
		"img,picture,video,canvas,iframe,svg,span,div,i,b,strong,p"
	)) {
		const picture = /^(img|picture|video|canvas|iframe)$/i.test(el.tagName);
		const drawn = el.tagName.toLowerCase() === "svg";
		// A picture inside a link is a picture; an icon inside a button is the button's.
		if (!picture && el.closest(control)) continue;
		if (picture || drawn) {
			if (!w.__caSeen(el)) continue;
			if (picture) return [];
			const inks = [el, ...el.querySelectorAll("*")].map((n) => getComputedStyle(n));
			if (inks.some((s) => hued(s.color) || hued(s.fill) || hued(s.stroke))) return [];
			continue;
		}
		// A small coloured box with a word, initials or an icon (a badge, an avatar, a tile), or a bar that draws data.
		const cs = getComputedStyle(el);
		if (!hued(cs.backgroundColor) || !w.__caSeen(el)) continue;
		const r = el.getBoundingClientRect();
		const named = !!(el.textContent?.trim() || el.querySelector("svg"));
		if (r.height >= 8 && (named ? r.height <= 96 && r.width <= 320 : r.width >= 48)) return [];
	}
	const r = root.getBoundingClientRect();
	return [
		{
			detector: "colorless-screen",
			severity: "warn",
			message: "nothing on this screen has a colour or a picture, except its controls and statuses",
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(root),
		},
	];
}
