import { detect, type Finding } from "../../lib/testing/detectors.ts";
import { type AuditBrowserPage, firstLine } from "./browser.ts";

/** What Playwright says when a control took the document away under a call. */
const NAVIGATED = /Execution context was destroyed|frame was detached/;

/**
 * `focus-after-tap`, run after everything else is judged: it activates controls, and a control may navigate.
 * A navigation it causes is answered with nothing (204), so the next control is judged on the same page; one that
 * still gets away (a script reloading the page) ends the check with a note.
 */
export async function tapCheck(page: AuditBrowserPage, notes: string[]): Promise<Finding[]> {
	const main = page.mainFrame();
	await page.route("**/*", (route) => {
		const req = route.request();
		return req.isNavigationRequest() && req.frame() === main
			? route.fulfill({ status: 204 })
			: route.continue();
	});
	try {
		return await detect(page, { only: ["focus-after-tap"] });
	} catch (e) {
		if (!NAVIGATED.test(firstLine(e))) throw e;
		notes.push(
			"a control navigated the page during the tap check: the controls after it were not tried"
		);
		return [];
	} finally {
		await page.unroute("**/*").catch(() => {});
	}
}
