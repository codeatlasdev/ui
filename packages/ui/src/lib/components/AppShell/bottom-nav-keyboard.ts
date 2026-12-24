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
	const measure = () => {
		// Pinch-zoom shrinks the visual viewport too: that is not a keyboard.
		if (vv.scale > 1.01) return;
		const away = open(html.clientHeight, vv.height);
		bar.toggleAttribute("data-ca-keyboard", away);
		html.toggleAttribute("data-ca-nav-away", away);
	};
	vv.addEventListener("resize", measure);
	measure();
	return () => {
		vv.removeEventListener("resize", measure);
		html.removeAttribute("data-ca-nav-away");
	};
}
