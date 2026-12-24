/** Between the focused field and the keyboard. */
const GAP = 24;

/**
 * Brings the focused field of the page over an iPhone's keyboard (#2872). The page gets the height the keyboard covers as
 * room to scroll into, until it closes. A field inside a layer or a pane is theirs.
 */
export function raise(): void {
	const vv = window.visualViewport;
	const field = document.activeElement;
	// Android shortens the page itself.
	const covered = document.documentElement.clientHeight - (vv?.height ?? 0);
	if (!vv || covered < 1 || !field || field.closest("dialog,[popover],.ca-agent-chat")) return;
	const below = field.getBoundingClientRect().bottom + GAP - vv.offsetTop - vv.height;
	if (below <= 0) return;
	const { style } = document.body;
	const { paddingBottom } = style;
	style.paddingBottom = `${covered}px`;
	window.scrollBy({ top: below, behavior: "instant" });
	const back = () => {
		if (document.documentElement.hasAttribute("data-ca-nav-away")) return;
		style.paddingBottom = paddingBottom;
		vv.removeEventListener("resize", back);
	};
	vv.addEventListener("resize", back);
}
