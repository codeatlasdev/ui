/**
 * The state of an app shell nobody opens in an audit (#2238): `SidebarNav` folded to the rail. On a page whose sidebar
 * is open, the visit folds it, judges the rail alone and opens it again; the rest of the page was judged already.
 */
import { detect, type Finding } from "../../lib/testing/detectors.ts";
import { detectCraft } from "../../lib/testing/detectors/craft.ts";
import type { AuditBrowserPage } from "./browser.ts";

/** Presses the sidebar's own button, then waits until the bar has stopped moving. In the page; false: there is none. */
async function pressSidebarToggle(open: boolean): Promise<boolean> {
	const button = document.querySelector<HTMLElement>(
		`.ca-sidenav__toggle${open ? "--rail" : ":not(.ca-sidenav__toggle--rail)"}`
	);
	if (!button?.getClientRects().length) return false;
	button.click();
	const width = () => document.querySelector(".ca-sidebar")?.getBoundingClientRect().width;
	for (let i = 0, still = 0, last = width(); i < 120 && still < 5; i++) {
		await new Promise(requestAnimationFrame);
		const now = width();
		still = now === last ? still + 1 : 0;
		last = now;
	}
	return true;
}

/** Which of the selectors name something in the shell's bar. In the page. */
const areInSidebar = (selectors: string[]) =>
	selectors.map((s) => !!s && !!document.querySelector(s)?.closest(".ca-sidebar"));

/** The findings of the folded sidebar; none on a page without one, and on a phone, where it is not shown. */
export async function collapsedCheck(page: AuditBrowserPage): Promise<Finding[]> {
	if (!((await page.evaluate(pressSidebarToggle, false)) as boolean)) return [];
	const found = [
		...(await detect(page, { only: ["label-overflow"] })),
		...(await detectCraft(page, { only: ["mid-word-break", "outside-nav"] })),
	];
	const mine = (await page.evaluate(
		areInSidebar,
		found.map((f) => f.selector ?? "")
	)) as boolean[];
	await page.evaluate(pressSidebarToggle, true);
	return found
		.filter((_, i) => mine[i])
		.map((f) => ({ ...f, message: `with the sidebar collapsed, ${f.message}` }));
}
