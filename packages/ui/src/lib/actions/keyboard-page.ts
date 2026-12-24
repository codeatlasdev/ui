// What the page needs while an iPhone's keyboard is open over it. Loaded when it opens.
import { takesKeys } from "../stores/keyboard-detector.js";

/** Between the focused field and the keyboard. */
const GAP = 24;
/** When to measure, in ms: iOS moves the page to the field by itself while the keyboard slides, and tells it a frame late. */
const LOOKS = [0, 300, 700];

const html = () => document.documentElement;
const open = () => html().matches("[data-ca-nav-away],[data-ca-keyboard]");
const end = () => html().scrollHeight - html().clientHeight;
let raised = false;
/** The reader was at the end of the page as the keyboard left: the bottom bar returns and makes it longer (#2874). */
let atEnd = false;

/**
 * iOS tells the new height when the keyboard has left: until then a pane stood short, over a blank band. Once no field has
 * the focus the page takes the screen back, and the keyboard slides off it (#2868).
 */
const giveBack = () =>
	requestAnimationFrame(() => {
		if (!open() || takesKeys()) return;
		atEnd = window.scrollY >= end() - 1;
		// The page, and the bottom bar that hides under a keyboard (`bottom-nav-keyboard.ts`).
		for (const el of document.querySelectorAll("[data-ca-keyboard]"))
			el.removeAttribute("data-ca-keyboard");
		html().removeAttribute("data-ca-nav-away");
		html().style.setProperty("--ca-app-h", `${html().clientHeight}px`);
		for (const gone of ["app-top", "viewport-gap", "kb-inset"])
			html().style.setProperty(`--ca-${gone}`, "0px");
		// A field tapped before the keyboard has left keeps it open, and iOS has nothing new to tell.
		document.addEventListener(
			"focusin",
			() => window.visualViewport?.dispatchEvent(new Event("resize")),
			{ once: true }
		);
	});

/** iOS leaves the page scrolled past its end when the room goes, and sometimes moves it there a moment later. */
const inside = () => {
	if (open()) return;
	if (atEnd || window.scrollY > end()) window.scrollTo({ top: end(), behavior: "instant" });
	atEnd = false;
};

/**
 * Brings the focused field of the page over an iPhone's keyboard (#2872). The page gets the height the keyboard covers as
 * room to scroll into, until it closes. A field inside a modal layer is the layer's.
 */
export function follow(_from?: number): void {
	const vv = window.visualViewport;
	const field = document.activeElement;
	// Android shortens the page itself.
	if (!vv || html().clientHeight - vv.height < 1) return;
	document.addEventListener("focusout", giveBack);
	if (raised || !field || !takesKeys(field) || field.closest(":modal,[popover]")) return;
	raised = true;
	const { style } = document.body;
	const { paddingBottom } = style;
	/** How far this moved the page: iOS may move it too, and then as much is taken back. */
	let moved = 0;
	for (const at of LOOKS)
		setTimeout(() => {
			// iOS gives a box from the top of what is seen, others from the top of the layout: in page pixels they agree.
			const { bottom } = field.getBoundingClientRect();
			const hidden = bottom + window.scrollY - vv.pageTop - vv.height;
			const by = Math.max(hidden + GAP, -moved);
			if ((hidden <= 0 && by >= 0) || !open() || field !== document.activeElement) return;
			style.paddingBottom = `${html().clientHeight - vv.height}px`;
			window.scrollBy({ top: by, behavior: "instant" });
			moved += by;
		}, at);
	const back = () => {
		if (open()) return;
		raised = false;
		style.paddingBottom = paddingBottom;
		inside();
		setTimeout(inside, 300);
		vv.removeEventListener("resize", back);
	};
	vv.addEventListener("resize", back);
}
