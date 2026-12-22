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

/** Posts the URL to the page and resolves truthy when `followPushClicks` (or the app's own listener) answers. */
const ask = (tab: WindowClientLike, url: string) =>
	new Promise<unknown>((resolve) => {
		const channel = new MessageChannel();
		channel.port1.onmessage = resolve;
		setTimeout(resolve, ANSWER_MS);
		tab.postMessage({ type: "navigate", url }, [channel.port2]);
	});

/** Brings the app to `url`: a window it already has, else a new one. */
export async function openClickUrl(clients: ClickClients, url: string, message: boolean) {
	const [tab] = await clients.matchAll({ type: "window", includeUncontrolled: true });
	if (!tab) return clients.openWindow(url);
	// Focus first: it needs the user activation of the click, which the wait for an answer would use up.
	await tab.focus().catch(() => {});
	// A window the worker does not control refuses `navigate`: it has come to the front anyway.
	if (!message || !(await ask(tab, url))) await tab.navigate(url).catch(() => {});
}
