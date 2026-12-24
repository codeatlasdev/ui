/** The inline script of the shell's stored layout. `restoreShell` is inlined: keep it self-contained (no imports, no outer refs). */
import { parseShellState, readStored, SHELL_KEY, SHELL_SCROLL_KEY } from "./shell-state.js";
import { PANEL_MAX_WIDTH, PANEL_MIN_WIDTH } from "./types.js";

/**
 * Body of the inline script. Reads the stored state with the functions of shell-state.ts (their text is passed
 * in: it cannot import them) and:
 * 1. sets `data-ca-panel="open|closed"` and `data-ca-module="<id>"` on `<html>` so CSS can paint
 *    the stored layout before any JS runs;
 * 2. when the shell has a resizable panel (`resize`), sets `--ca-panel-w-stored` on `<html>` to the
 *    stored panel width (clamped to `min`..`max`) so the panel and the content offset paint at
 *    that width before hydration;
 * 3. with `autoCollapseBelow`, paints the panel closed when the window is narrower (the stored
 *    preference stays as it is);
 * 4. restores the scroll of `.ca-panel__nav` (the node is already parsed: the script sits right
 *    after the sidebar markup) for the stored module.
 * The script does not know the shell's modules (they may differ between the server and the
 * client, and the `{@html}` text must not): the stored module is written unvalidated and the
 * component clears it after hydration when it is not one of its modules.
 */
export function restoreShell(
	read: typeof readStored,
	parse: typeof parseShellState,
	keys: [string, string],
	nav: Element | null,
	resize: [number, number] | null,
	below: number | null = null,
	open: boolean | null = null
): void {
	try {
		const h = document.documentElement;
		let stored: ReturnType<typeof parse> = { sections: {} };
		try {
			stored = parse(read(localStorage, keys[0]));
		} catch {}
		// The app's own `panelOpen` wins. `autoCollapseBelow`: narrower than the breakpoint the session starts closed;
		// storage is not touched.
		const panel = open ?? (below && innerWidth < below ? false : (stored.panel ?? true));
		h.setAttribute("data-ca-panel", panel ? "open" : "closed");
		const mod = stored.module;
		if (mod) h.setAttribute("data-ca-module", mod);
		else h.removeAttribute("data-ca-module");
		const width = resize && stored.panelWidth;
		if (width)
			h.style.setProperty(
				"--ca-panel-w-stored",
				`${Math.min(resize[1], Math.max(resize[0], Math.round(width)))}px`
			);
		else h.style.removeProperty("--ca-panel-w-stored");
		// Nothing stored: the module the server rendered (`data-ca-module` on the nav, #826).
		const top =
			nav && read(sessionStorage, keys[1])?.[mod || (nav.getAttribute("data-ca-module") ?? "")];
		if (nav && Number.isFinite(top) && (top as number) >= 0 && nav.scrollTop === 0)
			nav.scrollTop = top as number;
	} catch {}
}

const TAG = "<script data-ca-shell-script";

/** Everything before the arguments that differ from app to app. */
const start = () => {
	const nav = `document.currentScript.previousElementSibling.querySelector(".ca-panel__nav")`;
	return `(${restoreShell})(${readStored},${parseShellState},${JSON.stringify([SHELL_KEY, SHELL_SCROLL_KEY])},${nav},`;
};
/** Those arguments: numbers, `true`, `false` and `null`. */
const REST = /^(?:null|\[[\d.]+,[\d.]+\]),(?:null|[\d.]+),(?:null|true|false)\)$/;

/**
 * The shell's script in `page`, for `caThemeHandle` to give it the CSP's nonce or hash (#2852). Its whole text is
 * compared: a tag with the same attribute can come from somewhere else, and the policy is there to stop that one.
 */
export function findShellScript(page: string): { at: number; body: string } | undefined {
	const head = start();
	for (let at = page.indexOf(TAG); at >= 0; at = page.indexOf(TAG, at + 1)) {
		const from = at + TAG.length + 1;
		const body = page.slice(from, page.indexOf("</script>", from));
		if (page[from - 1] === ">" && body.startsWith(head) && REST.test(body.slice(head.length)))
			return { at, body };
	}
	return undefined;
}

/**
 * Inline `<script>` placed right after the sidebar in the server markup. Built here, not in the
 * component's markup: Vite's dependency scan would read a `<script>` there as a script block
 * (tests/svelte-script-tags.test.ts).
 */
export function shellScript(resizable = false, collapseBelow?: number, open?: boolean): string {
	const resize = resizable ? [PANEL_MIN_WIDTH, PANEL_MAX_WIDTH] : null;
	return `${TAG}>${start()}${JSON.stringify(resize)},${JSON.stringify(collapseBelow ?? null)},${JSON.stringify(open ?? null)})</script>`;
}
