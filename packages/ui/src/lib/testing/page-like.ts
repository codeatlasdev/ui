/**
 * What the testing helpers need of a Playwright `Page`: `evaluate` and a keyboard. Any page-like object fits, a
 * Playwright `Page` as is (#1828): `evaluate` is typed loosely to match its generic overloads.
 */
export interface PlaywrightPageLike {
	// oxlint-disable-next-line typescript/no-explicit-any -- structural match for Playwright's overloaded evaluate
	evaluate: (fn: any, arg?: any) => Promise<any>;
	keyboard: { press: (key: string) => Promise<void> };
}
