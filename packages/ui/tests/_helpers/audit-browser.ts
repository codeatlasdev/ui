import type { AuditBrowser, AuditBrowserPage } from "../../src/cli/audit/browser.ts";

/**
 * A browser whose one page renders. `answer` is what `evaluate` gives for a function of the audit, by its name; the
 * steps that load a page answer by themselves. `over` replaces methods of the page.
 */
export function fakeAuditBrowser(
	answer: (name: string) => unknown,
	over: Record<string, unknown> = {}
): AuditBrowser {
	const page = {
		goto: async () => ({ status: () => 200 }),
		waitForLoadState: async () => {},
		addInitScript: async () => {},
		screenshot: async () => {},
		on: () => {},
		url: () => "http://x.test/",
		keyboard: { press: async () => {} },
		setViewportSize: async () => {},
		emulateMedia: async () => {},
		mainFrame: () => page,
		route: async () => {},
		unroute: async () => {},
		evaluate: async (fn: { name: string }) => {
			if (fn.name === "scrollThrough") return { steps: 0, capped: false };
			if (fn.name === "settle") return [];
			if (fn.name === "isBlank") return false;
			if (fn.name === "scrollTo") return undefined;
			return answer(fn.name);
		},
		...over,
	} as unknown as AuditBrowserPage;
	return {
		newContext: async () => ({
			newPage: async () => page,
			storageState: async () => ({ cookies: [], origins: [] }),
			close: async () => {},
		}),
		close: async () => {},
	};
}
