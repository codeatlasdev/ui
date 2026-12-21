/**
 * Records every native `alert`, `confirm` and `prompt` call, for `reimplemented-component`. Register it in the
 * page BEFORE the app runs (`await page.addInitScript(observeNativeDialogs)`); in a DOM test call it once. It
 * calls the original afterwards, so a Playwright `dialog` handler still sees it. Self-contained: Playwright
 * serialises it.
 */
export function observeNativeDialogs(): void {
	const w = window as unknown as Record<string, unknown> & {
		__caNative?: { kind: string; message: string }[];
	};
	if (w.__caNative) return;
	const log: { kind: string; message: string }[] = [];
	w.__caNative = log;
	for (const kind of ["alert", "confirm", "prompt"]) {
		const original = w[kind] as (...args: unknown[]) => unknown;
		w[kind] = function (this: unknown, ...args: unknown[]) {
			log.push({ kind, message: String(args[0] ?? "") });
			return original.apply(this, args);
		};
	}
}
