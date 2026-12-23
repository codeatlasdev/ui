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

/** After the demo's own handlers: a router the demo has keeps working. */
export function holdDemoLinks(root: string) {
	document.addEventListener("click", (event) => {
		if (event.defaultPrevented || !(event.target instanceof Element)) return;
		const link = event.target.closest<HTMLAnchorElement>("a[href]");
		if (link?.closest(root) && leadsNowhere(link.href, location.href)) event.preventDefault();
	});
}
