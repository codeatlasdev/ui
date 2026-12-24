/**
 * A URL that runs script when followed or framed: these schemes, and an HTML document carried in `data:`. A browser
 * ignores controls and spaces in front, and tabs and newlines anywhere (removed before the test).
 */
const RUNS_SCRIPT = /^[\0- ]*(?:(?:java|vb)script:|data:\s*(?:text\/html|application\/xhtml))/i;

/**
 * `url` as written, or `undefined` when it runs script. For every `href`, frame `src` and `location` that takes
 * its value from data.
 */
export function linkUrl<T extends string | null | undefined>(url: T): T | undefined {
	return url && RUNS_SCRIPT.test(String(url).replace(/[\t\n\r]/g, "")) ? undefined : url;
}
