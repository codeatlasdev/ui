// ─── `vite dev` only: no frame of unstyled controls on reload (#2610) ───────────
// SvelteKit inlines the page's CSS in `<style data-sveltekit>` and removes it as it hydrates; a prebundled library
// injects its own only afterwards, so transitions animate from the browser defaults in between.

/** Runs in the page (its text is inlined, so self-contained): keeps that style two frames past its removal. */
export function keepDevStyles(): void {
	const watch = new MutationObserver(() => {
		const style = document.querySelector<HTMLStyleElement>("style[data-sveltekit]");
		if (!style) return;
		watch.disconnect();
		style.remove = () =>
			requestAnimationFrame(() =>
				requestAnimationFrame(() => Element.prototype.remove.call(style))
			);
	});
	watch.observe(document.documentElement, { childList: true, subtree: true });
}

export const DEV_STYLES_SCRIPT = `<script data-ca-dev-styles>(${keepDevStyles})()</script>`;
