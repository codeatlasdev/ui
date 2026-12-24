import { DEV } from "esm-env";
import { devWarn } from "./dev-warn.js";

/**
 * A URL that runs script when followed or framed: these schemes, and an HTML document carried in `data:`. A browser
 * ignores controls and spaces in front, and tabs and newlines anywhere (removed before the test).
 */
const RUNS_SCRIPT = /^[\0- ]*(?:(?:java|vb)script:|data:\s*(?:text\/html|application\/xhtml))/i;

/**
 * `url` as written, or `undefined` (with a development warning naming `where`) when it runs script.
 * For every `href`, frame `src` and `location` that takes its value from data.
 */
export function linkUrl<T extends string | null | undefined>(url: T, where: string): T | undefined {
	if (!url || !RUNS_SCRIPT.test(String(url).replace(/[\t\n\r]/g, ""))) return url;
	if (DEV) devWarn(`link:${where}`, `${where}: dropped a URL that would run script: ${url}`);
	return undefined;
}
