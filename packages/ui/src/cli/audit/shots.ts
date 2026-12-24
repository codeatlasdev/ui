// The two screenshots of one visit, and the sizes it is made at.
import { join } from "node:path";
import { VIEWPORTS } from "../../lib/testing/viewports.ts";
import { assertWritable } from "../paths.ts";
import { type AuditBrowserPage, type AuditState, firstLine } from "./browser.ts";
import { scrollTo } from "./in-page.ts";

/** The height of the named viewport of that width, else a phone, tablet or laptop height. */
export const heightFor = (width: number) =>
	Object.values(VIEWPORTS).find((v) => v.width === width)?.height ??
	(width < 600 ? 844 : width < 1000 ? 1024 : 800);
const slug = (s: string) =>
	s
		.replace(/^https?:\/\/[^/]+/, "")
		.replace(/[^a-z0-9]+/gi, "-")
		.replace(/^-+|-+$/g, "")
		.toLowerCase() || "index";

/** The end, then the top. A string is why they could not be taken. */
export async function takeShots(
	page: AuditBrowserPage,
	cwd: string,
	out: string,
	v: { index: number; route: string; state?: AuditState; width: number; scheme: string }
): Promise<{ top: string; end: string } | string> {
	const base = `${String(v.index).padStart(2, "0")}-${slug(v.route)}${v.state ? `-${slug(v.state.name)}` : ""}-${v.width}-${v.scheme}`;
	const top = join(out, `${base}-top.png`);
	const end = join(out, `${base}-end.png`);
	try {
		assertWritable(cwd, top);
		assertWritable(cwd, end);
		await page.evaluate(scrollTo, "end");
		await page.screenshot({ path: end, animations: "disabled", caret: "hide" });
		await page.evaluate(scrollTo, "top");
		await page.screenshot({ path: top, animations: "disabled", caret: "hide" });
	} catch (e) {
		return firstLine(e);
	}
	return { top, end };
}
