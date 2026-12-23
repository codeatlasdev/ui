let count = 0;
let restore: (() => void) | null = null;
/** iOS: the body, pinned where the reader is. `window.scrollY` reads 0 while it is on. */
let pin: ReturnType<typeof pinBody> | undefined;
/** Who has the page back in place right now (`withPageInPlace`): a lock taken meanwhile pins it afterwards. */
let inPlace = 0;

/** How far down the page the reader is, also with a layer open. Whoever keeps the position of the page reads this. */
export const pageScrollY = (): number => pin?.at() ?? window.scrollY;

/**
 * Runs `record` with the page where the reader left it, then pins it again. A browser and a router store the position of
 * the page when a history entry is added: behind a pinned body they store 0 and go back to the top (#2791).
 */
export async function withPageInPlace(record: () => void | Promise<void>): Promise<void> {
	inPlace++;
	pin?.off();
	try {
		await record();
	} finally {
		if (--inPlace === 0) pin?.on();
	}
}

function isIOS() {
	const ua = navigator.userAgent;
	return /iP(hone|ad|od)/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
}

/** overflow:hidden does not stop touch scrolling on iOS Safari: the body is pinned instead. */
function pinBody() {
	const { style } = document.body;
	const { position, top, width } = style;
	let place: { left: number; top: number } | undefined;
	return {
		at: () => place?.top,
		on() {
			if (place) return;
			place = { left: window.scrollX, top: window.scrollY };
			Object.assign(style, { position: "fixed", top: `-${place.top}px`, width: "100%" });
		},
		off() {
			if (!place) return;
			Object.assign(style, { position, top, width });
			// Instant: with `scroll-behavior: smooth` on the page the reader would watch it travel from the top.
			window.scrollTo({ ...place, behavior: "instant" });
			place = undefined;
		},
	};
}

/**
 * The document is left (a reload, a link, another tab) with the page pinned: a router reads the position in these events, and
 * capture on `window` runs before it. iOS has no `beforeunload`.
 */
function pinWhileShown(): () => void {
	const body = pinBody();
	pin = body;
	const show = () => {
		if (pin === body && inPlace === 0 && document.visibilityState === "visible") body.on();
	};
	const leave = () => body.off();
	const events = new AbortController();
	const options = { capture: true, signal: events.signal };
	window.addEventListener("pagehide", leave, options);
	window.addEventListener("pageshow", show, options);
	window.addEventListener("visibilitychange", () => (document.hidden ? leave() : show()), options);
	show();
	return () => {
		events.abort();
		pin = undefined;
		body.off();
	};
}

function apply(): () => void {
	const { style } = document.body;
	const scrollbar = window.innerWidth - document.documentElement.clientWidth;
	const { overflow, paddingRight } = style;

	if (scrollbar > 0) {
		const current = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
		style.paddingRight = `${current + scrollbar}px`;
	}
	const unpin = isIOS() ? pinWhileShown() : undefined;
	style.overflow = "hidden";

	return () => {
		Object.assign(style, { overflow, paddingRight });
		unpin?.();
	};
}

/**
 * Locks page scroll. Ref-counted: nested overlays share one lock, released when the last one
 * lets go. Compensates the scrollbar width with `padding-right` so layout does not jump, and
 * pins the body on iOS (restoring the scroll position on release).
 */
export function lockScroll(): () => void {
	if (typeof document === "undefined") return () => {};
	if (count === 0) restore = apply();
	count++;
	let released = false;
	return () => {
		if (released) return;
		released = true;
		count--;
		if (count === 0) {
			restore?.();
			restore = null;
		}
	};
}
