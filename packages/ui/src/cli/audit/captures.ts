// What a visit leaves on disk: the viewport it is taken at, the file's name and the two screenshots.
import { VIEWPORTS } from "../../lib/testing/viewports.ts";
import { assertWritable } from "../paths.ts";
import type { AuditBrowserPage } from "./browser.ts";
import { scrollTo } from "./in-page.ts";

/** The height of the named viewport of that width, else a phone, tablet or laptop height. */
export const heightFor = (width: number) =>
	Object.values(VIEWPORTS).find((v) => v.width === width)?.height ??
	(width < 600 ? 844 : width < 1000 ? 1024 : 800);
export const slug = (s: string) =>
	s
		.replace(/^https?:\/\/[^/]+/, "")
		.replace(/[^a-z0-9]+/gi, "-")
		.replace(/^-+|-+$/g, "")
		.toLowerCase() || "index";

/** The end of the page, then its top, so the page is left where the detectors expect it. */
export async function shootEnds(
	page: AuditBrowserPage,
	cwd: string,
	top: string,
	end: string
): Promise<void> {
	assertWritable(cwd, top);
	assertWritable(cwd, end);
	await page.evaluate(scrollTo, "end");
	await page.screenshot({ path: end, animations: "disabled", caret: "hide" });
	await page.evaluate(scrollTo, "top");
	await page.screenshot({ path: top, animations: "disabled", caret: "hide" });
}
