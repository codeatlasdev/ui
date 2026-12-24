// ─── The slices of Playwright the audit drives: a test passes fakes of these, the engine never imports Playwright ─

import type {
	RuntimeConsoleMessage,
	RuntimeRequest,
	RuntimeResponse,
} from "../../lib/testing/audit-runtime.ts";
import type { PageLike } from "../../lib/testing/detectors/page.ts";
import type { SessionContext } from "./session.ts";
import type { Scheme } from "./types.ts";

/** The slice of a Playwright `Route` the tap check uses. */
interface AuditRoute {
	request(): { method(): string; url(): string; isNavigationRequest(): boolean; frame(): unknown };
	fulfill(options: { status: number }): Promise<void>;
	abort(): Promise<void>;
	continue(): Promise<void>;
}

/** The slice of a Playwright `Page` the audit uses; it extends what the detectors need. */
export interface AuditBrowserPage extends PageLike {
	goto(
		url: string,
		options?: { waitUntil?: "load"; timeout?: number }
	): Promise<{ status(): number } | null>;
	waitForLoadState(state: "networkidle", options?: { timeout?: number }): Promise<void>;
	addInitScript(script: () => void): Promise<unknown>;
	emulateMedia(options: {
		colorScheme?: Scheme;
		reducedMotion?: "reduce" | "no-preference" | null;
	}): Promise<void>;
	screenshot(options: { path: string; animations?: "disabled"; caret?: "hide" }): Promise<unknown>;
	on(event: "crash", handler: () => void): unknown;
	on(event: "request", handler: (request: { method(): string; url(): string }) => void): unknown;
	// What `observeRuntime` listens on.
	on(event: "console", handler: (message: RuntimeConsoleMessage) => void): unknown;
	on(event: "pageerror", handler: (error: Error) => void): unknown;
	on(event: "requestfailed", handler: (request: RuntimeRequest) => void): unknown;
	on(event: "response", handler: (response: RuntimeResponse) => void): unknown;
	url(): string;
	mainFrame(): unknown;
	route(url: string, handler: (route: AuditRoute) => unknown): Promise<void>;
	unroute(url: string): Promise<void>;
}

export interface AuditContext {
	newPage(): Promise<AuditBrowserPage>;
	storageState(): Promise<{ cookies: unknown[]; origins: unknown[] }>;
	close(): Promise<void>;
}

export interface AuditBrowser {
	newContext(
		options: SessionContext & {
			viewport: { width: number; height: number };
			colorScheme: Scheme;
			deviceScaleFactor: number;
			hasTouch: boolean;
		}
	): Promise<AuditContext>;
	close(): Promise<void>;
}

/** A state of the screen to audit as well: `setup` puts the page in it (open a dialog, fill a form, switch a tab). */
export interface AuditState {
	name: string;
	/** Only these routes (as given in `routes`); default every route. */
	routes?: string[];
	/** Runs after the page is ready and before the detectors; a throw means the state could not be reached. */
	setup(page: AuditBrowserPage): Promise<void>;
}

/** Playwright's messages carry a call log after the first line. */
export const firstLine = (e: unknown) =>
	(e instanceof Error ? e.message : String(e)).split("\n")[0];
