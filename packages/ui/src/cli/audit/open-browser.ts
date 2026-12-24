// Opens the browser of an audit run: the one the options name, else the project's Playwright, else an installed Chrome (#2216).
import { openBrowser } from "../cdp/open.ts";
import { loadPlaywright } from "../compare.ts";
import type { AuditBrowser } from "./browser.ts";
import type { AuditOptions } from "./engine.ts";
import { AuditSetupError } from "./types.ts";

export async function openAuditBrowser(
	o: Pick<AuditOptions, "launch" | "cwd" | "cdp" | "cdpLocalOnly" | "chrome" | "session">,
	log: (line: string) => void
): Promise<AuditBrowser> {
	try {
		if (o.launch) return await o.launch();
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
