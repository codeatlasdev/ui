// ─── Push, service worker half: where a notification click lands ──

/** The part of a `WindowClient` a click uses. */
export interface WindowClientLike {
	url: string;
	navigate(url: string): Promise<unknown>;
	focus(): Promise<unknown>;
	postMessage(message: unknown, transfer: MessagePort[]): void;
}

interface ClickClients {
	matchAll(options?: {
		type?: string;
		includeUncontrolled?: boolean;
	}): Promise<readonly WindowClientLike[]>;
	openWindow(url: string): Promise<unknown>;
}

/** How long the page has to answer before the worker navigates it, so a page with no listener never leaves the click dead. */
const ANSWER_MS = 2000;

/** Posts the URL to the page and resolves whether `followPushClicks` (or the app's own listener) answered. */
function ask(tab: WindowClientLike, url: string): Promise<boolean> {
	const { port1, port2 } = new MessageChannel();
	return new Promise((resolve) => {
		const done = (answered: boolean) => {
			clearTimeout(timer);
			port1.close();
			resolve(answered);
		};
		const timer = setTimeout(done, ANSWER_MS, false);
		port1.onmessage = () => done(true);
		tab.postMessage({ type: "navigate", url }, [port2]);
	});
}

/** Brings the app to `url`: a window it already has, else a new one. */
export async function openClickUrl(clients: ClickClients, url: string, message: boolean) {
	const [tab] = await clients.matchAll({ type: "window", includeUncontrolled: true });
	if (!tab) {
		await clients.openWindow(url);
		return;
	}
	if (message) {
		// Focus first: it needs the user activation of the click, which the wait for an answer would use up.
		await tab.focus().catch(() => {});
		if (!(await ask(tab, url))) await tab.navigate(url).catch(() => {});
		return;
	}
	// A window the worker does not control refuses `navigate`: it still comes to the front.
	await tab.navigate(url).catch(() => {});
	await tab.focus();
}
