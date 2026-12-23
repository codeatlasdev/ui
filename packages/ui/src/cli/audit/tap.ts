import { DEFAULTS, type Finding } from "../../lib/testing/detectors.ts";
import { focusAfterTap } from "../../lib/testing/detectors/focus-after-tap.ts";
import { finish, runnerFor } from "../../lib/testing/detectors/runner.ts";
import { installSelector } from "../../lib/testing/detectors/selector.ts";
import { type AuditBrowserPage, firstLine } from "./browser.ts";

/** What Playwright says when a control took the document away under a call. */
const NAVIGATED = /Execution context was destroyed|frame was detached/;
const READS = /^(GET|HEAD|OPTIONS)$/;

/**
 * `focus-after-tap`, run after everything else is judged and only when asked for (`--tap`): it activates controls, on
 * the app's dev server and its data. No request that writes leaves the page (#2658), and the notes say what was pressed
 * and what was stopped. A write that never reaches the network (a native bridge, a WebSocket) it cannot stop.
 *
 * A navigation it causes is answered with nothing (204), so the next control is judged on the same page; one that
 * still gets away (a script reloading the page) ends the check with a note.
 */
export async function tapCheck(page: AuditBrowserPage, notes: string[]): Promise<Finding[]> {
	const main = page.mainFrame();
	const pressed: string[] = [];
	const stopped = new Set<string>();
	await page.route("**/*", (route) => {
		const req = route.request();
		if (req.isNavigationRequest() && req.frame() === main) return route.fulfill({ status: 204 });
		if (READS.test(req.method())) return route.continue();
		stopped.add(`${req.method()} ${new URL(req.url()).pathname}`);
		return route.abort();
	});
	try {
		const run = runnerFor(page);
		await run(() => window.scrollTo(0, 0));
		await run(installSelector);
		return await finish(
			run,
			await focusAfterTap(page, run, DEFAULTS.tapMax, (label) => pressed.push(label.slice(0, 40)))
		);
	} catch (e) {
		if (!NAVIGATED.test(firstLine(e))) throw e;
		notes.push(
			"a control navigated the page during the tap check: the controls after it were not tried"
		);
		return [];
	} finally {
		await page.unroute("**/*").catch(() => {});
		const names = pressed.map((label) => `"${label}"`).join(", ");
		if (names)
			notes.push(
				`the tap check pressed ${pressed.length} control${pressed.length > 1 ? "s" : ""}: ${names}`
			);
		if (stopped.size)
			notes.push(
				`the tap check stopped what those controls tried to write: ${[...stopped].join(", ")}`
			);
	}
}
