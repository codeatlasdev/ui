// The social card of a page: the paper, the type and the mark of the site. A page with something to show (the home page,
// a template) shows it; the others are their title.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pageShot, type ShotSize } from "../src/lib/page-shot.ts";
import { theme } from "../src/theme.ts";

const FONT = new URL(
	"../node_modules/@fontsource-variable/host-grotesk/files/host-grotesk-latin-wght-normal.woff2",
	import.meta.url
);
const font = readFileSync(FONT).toString("base64");

/** The light colours of the site's own theme file. */
const preset = theme.presets?.[0];
const { background, text, textSecondary } = preset?.colors?.light ?? {};

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const CSS = `
@font-face { font-family: "Host Grotesk"; src: url(data:font/woff2;base64,${font}) format("woff2"); font-weight: 300 800; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; overflow: hidden; position: relative; padding: 64px 72px; background: ${background}; color: ${text}; font-family: "Host Grotesk", sans-serif; }
.site { display: flex; align-items: center; gap: 16px; font-size: 30px; font-weight: 600; letter-spacing: -0.02em; }
.site svg { width: 48px; height: 48px; }
.say { position: absolute; left: 72px; right: 72px; bottom: 64px; }
h1 { font-size: 84px; line-height: 1.04; font-weight: 600; letter-spacing: -0.045em; text-wrap: balance; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; padding-bottom: 0.1em; }
h1.long { font-size: 66px; }
h1 em { color: ${preset?.color}; font-style: normal; }
p { margin-top: 20px; max-width: 960px; color: ${textSecondary}; font-size: 32px; line-height: 1.35; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.shows .say { right: 712px; }
.shows h1 { font-size: 60px; -webkit-line-clamp: 4; }
.shows p { font-size: 26px; -webkit-line-clamp: 4; }
.shot { position: absolute; overflow: hidden; border-radius: 22px; background: #fff; box-shadow: 0 30px 70px -20px rgb(23 23 26 / 0.35), 0 6px 18px rgb(23 23 26 / 0.12); }
.shot img { display: block; width: 100%; }
.desk { left: 588px; top: 76px; width: 760px; height: 475px; }
.phone { left: 520px; top: 214px; width: 196px; height: 402px; border-radius: 28px; }
`;

export interface OgCard {
	title: string;
	/** The home page's own headline, with its coloured word. Trusted markup. */
	headline?: string;
	description: string;
	/** Inline SVG, already coloured. */
	mark: string;
	siteName: string;
	/** Data URIs of what the page shows. */
	shots?: { desk: string; phone: string };
}

/** The route whose picture a card shows, when it has one. */
export function shownRoute(pathname: string): string | undefined {
	if (pathname === "/") return "/templates/stride/";
	if (pathname === "/templates/") return "/templates/relay/";
	return pathname.startsWith("/templates/") ? pathname : undefined;
}

/** The pictures of a route, taken by `page-shots.ts` earlier in the same build. */
export function shotsOf(dist: string, route: string): OgCard["shots"] {
	const read = (size: ShotSize) => {
		const file = join(dist, pageShot(route, "light", size));
		return existsSync(file)
			? `data:image/jpeg;base64,${readFileSync(file).toString("base64")}`
			: undefined;
	};
	const desk = read("desk");
	const phone = read("phone");
	return desk && phone ? { desk, phone } : undefined;
}

export function siteCard(o: OgCard): string {
	const size = o.title.length > 34 ? ' class="long"' : "";
	const shots = o.shots
		? `<div class="shot desk"><img src="${o.shots.desk}" alt=""></div><div class="shot phone"><img src="${o.shots.phone}" alt=""></div>`
		: "";
	return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${CSS}</style></head><body${shots ? ' class="shows"' : ""}>
<div class="site">${o.mark}<span>${escape(o.siteName)}</span></div>
<div class="say"><h1${size}>${o.headline ?? escape(o.title)}</h1>${o.description ? `<p>${escape(o.description)}</p>` : ""}</div>${shots}
</body></html>`;
}
