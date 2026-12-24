// The shape of a `codeatlas-ui audit --setup` file (#2664): what `audit_screen` and the command load from the app.

/** The part of the audited page (a Playwright `Page` when the project has Playwright) a setup file is handed. */
export interface AuditSetupPage {
	addInitScript(script: () => void): Promise<unknown>;
	evaluate<R>(fn: () => R): Promise<R>;
	keyboard: { press(key: string): Promise<void> };
}

/** A state of a screen to audit as well as the route itself, reported as `route [name]`. */
export interface AuditSetupState<Page = AuditSetupPage> {
	name: string;
	/** Only these routes (as given to the audit); default every route. */
	routes?: string[];
	/** Puts the page in the state: open a dialog, fill a form, switch a tab. A throw means it could not be reached. */
	setup(page: Page): Promise<void>;
}

/** What a setup module exports. Both are optional. */
export interface AuditSetup<Page = AuditSetupPage> {
	/** Runs on every new page before it loads: mock a native bridge with `page.addInitScript`. */
	init?(page: Page): Promise<unknown>;
	states?: AuditSetupState<Page>[];
}
