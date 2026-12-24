// Puts the page back where it was before Android's keyboard. Loaded when the keyboard opens.

let waiting = false;

/**
 * Android shortens the page for the keyboard and moves the reader to the field. When it closes, Chromium leaves the page
 * higher than it was, and the bottom bar that returns makes it longer still: a reader at the end had the field behind the
 * bar (#2876). `from` is the scroll as the field was tapped. A reader who has moved on stays there, or at the
 * end when the shorter page went further (#2882).
 */
export function follow(from: number): void {
	const html = document.documentElement;
	const vv = window.visualViewport;
	const open = () => html.hasAttribute("data-ca-nav-away");
	// The keyboard may have closed while this was loading.
	if (waiting || !vv || !open()) return;
	waiting = true;
	const field = document.activeElement;
	const { href } = location;
	const heard = new AbortController();
	const { signal } = heard;
	let moved = false;
	/** Where the page was last, with the keyboard open. */
	let last = window.scrollY;
	const theirs = () => {
		moved = true;
	};
	const closed = () => {
		if (open()) return;
		vv.removeEventListener("resize", closed);
		waiting = false;
		const to = moved ? last : from;
		moved = false;
		const go = () => {
			if (moved || open() || !field?.isConnected || location.href !== href) return;
			const end = html.scrollHeight - html.clientHeight;
			window.scrollTo({ top: Math.min(to, end), behavior: "instant" });
		};
		go();
		// The browser takes its toolbar back a frame later and undoes that, and the bar takes its room when it is drawn.
		vv.addEventListener("resize", go, { signal });
		const grown = new ResizeObserver(go);
		grown.observe(document.body);
		setTimeout(() => {
			grown.disconnect();
			heard.abort();
		}, 300);
	};
	window.addEventListener("touchmove", theirs, { signal, passive: true });
	document.addEventListener("focusin", theirs, { signal });
	const scrolled = () => {
		if (open()) last = window.scrollY;
	};
	window.addEventListener("scroll", scrolled, { signal, passive: true });
	vv.addEventListener("resize", closed);
}
