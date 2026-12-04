/**
 * A page for `detect` (`@codeatlasdev/ui/testing/detectors`) that evaluates in an iframe's own window, the way
 * Playwright evaluates in a page. It runs each detector as an inline `<script>` in the frame: the site's CSP allows
 * inline scripts and refuses eval, so building the detector from a string threw in production and the demos never
 * finished (#1779). The detector functions are self-contained, so their source runs the same in the frame.
 */
let seq = 0;

type Call = { arg: unknown; resolve: (v: unknown) => void; reject: (e: unknown) => void };

export function framePage(win: Window) {
	const slots = win as unknown as Record<string, Call | undefined>;
	const evaluate = (fn: (a: never) => unknown, arg?: unknown) =>
		new Promise<unknown>((resolve, reject) => {
			const key = `__caDetect${++seq}`;
			slots[key] = { arg, resolve, reject };
			const script = win.document.createElement("script");
			script.textContent = `(function(){var c=window.${key};delete window.${key};try{Promise.resolve((${fn.toString()})(c.arg)).then(c.resolve,c.reject)}catch(e){c.reject(e)}})()`;
			win.document.head.append(script);
			script.remove();
			// An inline script runs as it is inserted; one still waiting here was refused (a stricter policy).
			if (slots[key]) {
				delete slots[key];
				reject(new Error("the frame refused to run the detector script"));
			}
		});
	return { evaluate, keyboard: { press: async () => {} } };
}
