import { keyboardDetector } from "../../stores/keyboard-detector.js";

/**
 * Marks the bar `data-ca-keyboard` while an on-screen keyboard is open, and its CSS hides it (#2316). Its own
 * listener, not the `viewport` store: the shell pays for the detection only.
 */
export function hideUnderKeyboard(bar: HTMLElement): (() => void) | undefined {
	const vv = window.visualViewport;
	if (!vv) return;
	const html = document.documentElement;
	const open = keyboardDetector(html);
	// Chromium has moved the page by the time it tells the new height: where it was is read at the tap (#2876).
	let from = 0;
	const tapped = () => (from = scrollY);
	html.addEventListener("pointerdown", tapped, true);
	const hide = (away: boolean) => {
		bar.toggleAttribute("data-ca-keyboard", away);
		html.toggleAttribute("data-ca-nav-away", away);
		if (!away) return;
		// Android shortens the page itself and brings the field up; iOS leaves both to us.
		void (
			html.clientHeight - vv.height < 1
				? import("../../actions/page-return.js")
				: import("../../actions/keyboard-page.js")
		).then((m) => m.follow(from));
	};
	const measure = () => {
		// Pinch-zoom shrinks the visual viewport too: that is not a keyboard.
		if (vv.scale <= 1.01) hide(open(html.clientHeight, vv.height));
	};
	vv.addEventListener("resize", measure);
	measure();
	return () => {
		html.removeEventListener("pointerdown", tapped, true);
		vv.removeEventListener("resize", measure);
		hide(false);
	};
}
