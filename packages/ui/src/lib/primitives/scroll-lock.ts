let count = 0;
let restore: (() => void) | null = null;
/** Who needs the page unlocked right now (`withPageInPlace`). */
let recording = 0;

// On iOS the body is pinned while a layer is open and the window reads 0. A browser, a router and a reload record the
// position of the page at moments of their own, so the lock lets go for each of them and takes the page again after (#2791).
function letGo() {
	restore?.();
	restore = null;
}
function takeAgain() {
	if (count && !recording) restore ??= apply();
}

/** How far down the page the reader is, also with a layer open. Whoever keeps the position of the page reads this. */
export const pageScrollY = (): number =>
	window.scrollY || -Number.parseFloat(document.body.style.top) || 0;

/** Runs `record` with the page where the reader left it, also with a layer open: what adds a history entry, or navigates. */
export async function withPageInPlace(record: () => void | Promise<void>): Promise<void> {
	recording++;
	letGo();
	try {
		await record();
	} finally {
		recording--;
		takeAgain();
	}
}

/**
 * Puts the page back in place when it is left with a layer open (a reload, a link, another tab), where a router records
 * its position. Capture runs before the router's own listeners. Returns what stops it.
 */
export function inPlaceOnLeave(): () => void {
	const events = new AbortController();
	for (const type of ["pagehide", "pageshow", "visibilitychange"])
		window.addEventListener(
			type,
			() => (type === "pagehide" || document.hidden ? letGo() : takeAgain()),
			{ capture: true, signal: events.signal }
		);
	return () => events.abort();
}

function isIOS() {
	const ua = navigator.userAgent;
	return /iP[aho]/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
}

function apply(): () => void {
	const html = document.documentElement;
	const body = document.body;
	const scrollbar = window.innerWidth - html.clientWidth;
	const { overflow, paddingRight, position, top, width } = body.style;
	const scrollY = window.scrollY;
	const scrollX = window.scrollX;
	const ios = isIOS();

	if (scrollbar > 0) {
		const current = parseFloat(getComputedStyle(body).paddingRight) || 0;
		body.style.paddingRight = `${current + scrollbar}px`;
	}
	body.style.overflow = "hidden";
	if (ios) {
		// overflow:hidden does not stop touch scrolling on iOS Safari: pin the body instead.
		body.style.position = "fixed";
		body.style.top = `-${scrollY}px`;
		body.style.width = "100%";
	}

	return () => {
		Object.assign(body.style, { overflow, paddingRight });
		if (ios) {
			Object.assign(body.style, { position, top, width });
			// Instant: with `scroll-behavior: smooth` on the page the reader would watch it travel from the top.
			window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
		}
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
