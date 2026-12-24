// A button is on the screen before the script that answers it: on a slow line a press was lost, with no sign. The last
// one waits for its island and is pressed again when the island is ready.

/** A press older than this is forgotten: an answer that comes much later is a surprise. */
export const PATIENCE = 10_000;

/** Runs from the head, before any island: it must not import anything (`earlyPressScript` writes it into the page). */
export function holdEarlyPress(patience: number): void {
	const ISLAND = "astro-island[ssr]";
	let held: { button: Element; at: number } | undefined;
	const release = () => {
		held?.button.removeAttribute("aria-busy");
		held = undefined;
	};
	document.addEventListener(
		"click",
		(event) => {
			const button = event.target instanceof Element ? event.target.closest("button") : null;
			release();
			const island = button?.closest(ISLAND);
			if (!button || !island) return;
			held = { button, at: Date.now() };
			button.setAttribute("aria-busy", "true");
			new MutationObserver((_, seen) => {
				if (island.matches(ISLAND)) return;
				seen.disconnect();
				if (held?.button !== button) return;
				const late = Date.now() - held.at > patience;
				release();
				if (!late && button.isConnected) (button as HTMLButtonElement).click();
			}).observe(island, { attributeFilter: ["ssr"] });
		},
		true
	);
}

export const earlyPressScript = `(${holdEarlyPress})(${PATIENCE})`;
