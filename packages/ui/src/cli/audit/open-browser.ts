// Opens the browser of an audit run: the one the options name, else the project's Playwright, else an installed Chrome (#2216).
import { openBrowser } from "../cdp/open.ts";
import { loadPlaywright } from "../compare.ts";
import type { AuditBrowser } from "./browser.ts";
import type { AuditOptions } from "./engine.ts";
import { AuditSetupError, type Engine } from "./types.ts";

const INSTALL_WEBKIT = "bun add -d playwright && bunx playwright install webkit";

/** WebKit comes from the project's Playwright alone: no installed browser and no `--cdp` is one. */
async function openWebkit(
	o: Pick<AuditOptions, "cwd" | "cdp" | "chrome">,
	log: (line: string) => void
): Promise<AuditBrowser> {
	if (o.cdp || o.chrome)
		throw new Error("--browser webkit cannot use --cdp or --chrome: they are Chromium");
	const webkit = loadPlaywright(o.cwd ?? process.cwd())?.webkit;
	if (!webkit)
		throw new Error(`--browser webkit needs Playwright in the project (${INSTALL_WEBKIT})`);
	try {
		const browser = (await webkit.launch()) as AuditBrowser;
		log("browser: Playwright WebKit");
		return browser;
	} catch (e) {
		throw new Error(`${(e as Error).message.split("\n")[0]}\nbunx playwright install webkit`);
	}
}

export async function openAuditBrowser(
	o: Pick<AuditOptions, "launch" | "cwd" | "cdp" | "cdpLocalOnly" | "chrome" | "session">,
	log: (line: string) => void,
	engine: Engine = "chromium"
): Promise<AuditBrowser> {
	try {
		if (o.launch) return await o.launch(engine);
		if (engine === "webkit") return await openWebkit(o, log);
		const pw = loadPlaywright(o.cwd ?? process.cwd());
		const { browser, using } = await openBrowser({
			cdp: o.cdp,
			cdpLocalOnly: o.cdpLocalOnly,
			chrome: o.chrome,
			playwright: pw && (() => pw.chromium.launch()),
			needsPlaywright: o.session?.login ? "--login" : undefined,
		});
		log(`browser: ${using}`);
		return browser;
	} catch (e) {
		throw new AuditSetupError(e instanceof Error ? e.message : String(e));
	}
}
