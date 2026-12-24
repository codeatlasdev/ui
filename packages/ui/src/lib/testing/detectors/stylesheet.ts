/**
 * Library components on a page without the library's global stylesheet: nothing has a size, a space or a color of
 * its own, and every other measure of the layout only follows from that. It runs in the page, so it uses nothing
 * from outside.
 */
import type { Finding } from "../detectors.js";

export function stylesheetInPage(): Finding[] {
	const component = document.querySelector('[class^="ca-"], [class*=" ca-"]');
	// A token only `tokens.css` declares: no theme and no component sets it.
	if (
		!component ||
		getComputedStyle(document.documentElement).getPropertyValue("--ca-z-modal").trim()
	)
		return [];
	return [
		{
			detector: "global-stylesheet",
			severity: "error",
			selector: "html",
			message:
				"this page renders library components without @codeatlasdev/ui/styles/global.css, so it has no style",
		},
	];
}
