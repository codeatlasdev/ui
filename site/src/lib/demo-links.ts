// A link inside a live demo points at a page of an app that does not exist (`/projects/revenue`): following it took the
// visitor to the 404 page. The demo shows the link and stays; one that leads to a page of this site works.
import { DESTINATIONS } from "./nav.ts";

const HERE = new Set(DESTINATIONS.map((d) => d.href.split("/")[1]));

/** True when `href` would leave the site's own pages for an address that only the demo knows. */
export function leadsNowhere(href: string, from: string): boolean {
	const to = new URL(href, from);
	const at = new URL(from);
	if (to.origin !== at.origin || to.pathname === at.pathname || to.pathname === "/") return false;
	return !HERE.has(to.pathname.split("/")[1]);
}

/** The classes of the boxes a live demo is drawn in. `scripts/page-check.ts` reads the built pages by them too. */
export const DEMO_AREAS = ["demo__preview", "preview", "ca-pstage", "fits__stage", "live__stage"];

/** After the demo's own handlers: a router the demo has keeps working. A middle click opens a tab too. */
export function holdDemoLinks() {
	const areas = DEMO_AREAS.map((c) => `.${c}`).join(", ");
	const hold = (event: MouseEvent) => {
		if (event.defaultPrevented || !(event.target instanceof Element)) return;
		const link = event.target.closest<HTMLAnchorElement>("a[href]");
		if (link?.closest(areas) && leadsNowhere(link.href, location.href)) event.preventDefault();
	};
	document.addEventListener("click", hold);
	document.addEventListener("auxclick", hold);
}

/**
 * The served HTML of a demo, as part of a docs page. A demo of a whole screen brings its own `h1` and `main`, and a page
 * has one of each; links only the demo knows are not for a crawler. The code the reader copies does not change, and
 * hydration keeps the served nodes.
 */
export function frameDemo(html: string, from: string): string {
	return html
		.replace(/<h1(?=[\s>])/g, '<div role="heading" aria-level="3"')
		.replace(
			/<main(\s[^>]*)?>/g,
			(_, attributes = "") => `<div${attributes.replace(/\sid="main"/, "")}>`
		)
		.replace(/<\/(h1|main)>/g, "</div>")
		.replace(/<a\s[^>]*>/g, (tag) => {
			const href = /\shref="([^"]*)"/.exec(tag)?.[1];
			if (href === undefined || !leadsNowhere(href.replaceAll("&amp;", "&"), from)) return tag;
			return /\srel="/.test(tag)
				? tag.replace(/\srel="([^"]*)"/, ' rel="$1 nofollow"')
				: tag.replace(/^<a/, '<a rel="nofollow"');
		});
}
