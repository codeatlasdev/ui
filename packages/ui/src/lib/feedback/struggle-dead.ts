// ─── A click that nothing answers ──────────────────────────────────────────────

const CONTROL =
	'button, summary, input[type="button"], [onclick], [role="button"], [role="link"], [role="tab"], [role="switch"], [role="option"], [role^="menuitem"]';
/** A click here is answered by the browser with nothing a page can see, or by nothing on purpose. */
const NATIVE =
	'a[href]:not([href="#"]):not([href^="javascript:"]), input:not([type="button"]), textarea, select, label, canvas, video, audio, [contenteditable]:not([contenteditable="false"]), [aria-selected="true"], [aria-current]:not([aria-current="false"])';
/** Anything of these after the click is an answer. */
const ANSWERS = [
	"submit",
	"invalid",
	"input",
	"change",
	"focusin",
	"blur",
	"scroll",
	"toggle",
	"beforetoggle",
	"copy",
	"cut",
	"play",
	"pause",
	"fullscreenchange",
	"visibilitychange",
	"beforeprint",
	"popstate",
	"hashchange",
	"pagehide",
	"beforeunload",
];

function controlOf(target: Element): Element | null {
	if (!target.closest || target.closest(NATIVE)) return null;
	const control = target.closest(CONTROL);
	if (control) return control;
	const view = target.ownerDocument.defaultView;
	return view?.getComputedStyle(target).cursor === "pointer" ? target : null;
}

/** Calls `answered` for the first request made from now on; returns the way to stop watching. */
function onRequest(view: Window & typeof globalThis, answered: () => void): () => void {
	const fetched = view.fetch;
	const xhr = view.XMLHttpRequest?.prototype;
	const sent = xhr?.send;
	const fetch = ((...args) => {
		answered();
		return fetched.apply(view, args);
	}) as typeof view.fetch;
	function send(this: XMLHttpRequest, body?: Parameters<XMLHttpRequest["send"]>[0]) {
		answered();
		sent.call(this, body);
	}
	if (typeof fetched === "function") view.fetch = fetch;
	if (xhr) xhr.send = send;
	return () => {
		// Someone who wrapped after us keeps their wrapper; ours only passes through.
		if (view.fetch === fetch) view.fetch = fetched;
		if (xhr?.send === send) xhr.send = sent;
	};
}

/** `watch()` every click; `fire` when `windowMs` pass with no DOM change, navigation, request, layer or focus move. */
export function createDeadClicks(
	{ windowMs = 1000 }: { windowMs?: number },
	fire: (target: Element) => void
) {
	let pending: { control: Element; stop: () => void } | undefined;
	let signalled = new WeakSet<Element>();
	const cancel = () => {
		pending?.stop();
		pending = undefined;
	};

	function watch(e: Event) {
		const control = controlOf(e.target as Element);
		// The same dead control clicked again keeps the window it opened.
		if (pending && pending.control === control) return;
		cancel();
		const view = control?.ownerDocument.defaultView;
		if (!control || !view || signalled.has(control)) return;
		const url = view.location.href;
		const answered = (event?: Event | MutationRecord[]) => {
			if (event instanceof view.Event) {
				const at = event.target as Node;
				// The clicked control taking focus is not an answer, nor is an element losing it.
				if (event.type === "blur" && event.target !== view) return;
				if (event.type === "focusin" && (control.contains(at) || at.contains(control))) return;
			}
			cancel();
		};
		const observer = new view.MutationObserver(answered);
		observer.observe(control.ownerDocument.documentElement, {
			subtree: true,
			childList: true,
			attributes: true,
			characterData: true,
		});
		for (const type of ANSWERS) view.addEventListener(type, answered, true);
		const unpatch = onRequest(view, cancel);
		const timer = setTimeout(() => {
			cancel();
			if (view.location.href !== url || !control.isConnected) return;
			signalled.add(control);
			fire(control);
		}, windowMs);
		pending = {
			control,
			stop() {
				clearTimeout(timer);
				observer.disconnect();
				for (const type of ANSWERS) view.removeEventListener(type, answered, true);
				unpatch();
			},
		};
	}

	return {
		watch,
		cancel,
		reset() {
			cancel();
			signalled = new WeakSet();
		},
	};
}
