// Which browser a command drives (#2216): the one it was told to, else the project's Playwright, else an installed Chrome.
import { type CdpBrowser, connectChrome } from "./browser.ts";
import { type ChromeLookup, findChrome } from "./find-chrome.ts";
import { launchChrome } from "./launch.ts";

export interface BrowserChoice {
	/** The address of a running browser: `http://127.0.0.1:9222`. */
	cdp?: string;
	/** Refuse a `cdp` that is not on this machine, and a socket it answers that is not either. */
	cdpLocalOnly?: boolean;
	/** The executable to start: Chrome, Edge, Chromium. */
	chrome?: string;
	/** The project's Playwright, when it is installed. */
	playwright: (() => Promise<unknown>) | null;
	/** What the command does needs Playwright itself (a `--login` module drives its `Page`). */
	needsPlaywright?: string;
	lookup?: ChromeLookup;
}

export const NO_BROWSER =
	"no browser found: install Chrome, Edge or Chromium, point CHROME_PATH or --chrome at one, attach to a running one with --cdp http://127.0.0.1:9222, or add Playwright (bun add -d playwright && bunx playwright install chromium)";

/** Opens the browser and says which one it is. Throws with what to do when there is none. */
export async function openBrowser(
	o: BrowserChoice
): Promise<{ browser: CdpBrowser; using: string }> {
	const asked = o.cdp || o.chrome;
	if (o.needsPlaywright && (asked || !o.playwright))
		throw new Error(
			`${o.needsPlaywright} needs Playwright in the project (bun add -d playwright && bunx playwright install chromium); a saved session does not: --storage-state auth.json`
		);
	if (o.cdp)
		return { browser: await connectChrome(o.cdp, { localOnly: o.cdpLocalOnly }), using: o.cdp };
	if (o.chrome) return { browser: await launchChrome(o.chrome), using: o.chrome };
	let why = "";
	if (o.playwright)
		try {
			// Playwright's browser has every method the callers use; `CdpBrowser` is the slice of it they see.
			return { browser: (await o.playwright()) as CdpBrowser, using: "Playwright" };
		} catch (e) {
			// Installed without its Chromium: an installed Chrome does the same job.
			why = (e as Error).message.split("\n")[0];
			if (o.needsPlaywright) throw new Error(`${why}\nbunx playwright install chromium`);
		}
	const path = findChrome(o.lookup);
	if (!path) throw new Error(why ? `${why}\n${NO_BROWSER}` : NO_BROWSER);
	return { browser: await launchChrome(path), using: path };
}
