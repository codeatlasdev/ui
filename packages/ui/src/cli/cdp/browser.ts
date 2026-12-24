// The browser the audit drives over the DevTools protocol, and how to attach to a running one (#2216).
import { readFileSync } from "node:fs";
import { CdpConnection } from "./connection.ts";
import { CdpPage } from "./page.ts";

interface Origin {
	origin: string;
	localStorage: { name: string; value: string }[];
}
export interface CdpContextOptions {
	viewport?: { width: number; height: number };
	colorScheme?: string;
	hasTouch?: boolean;
	/** A Playwright storage state (a file or its content): cookies and local storage. */
	storageState?: string | { cookies: unknown[]; origins: unknown[] };
}

/** A browser of the protocol: every page is in a context of its own, so a running browser's tabs are never touched. */
export class CdpBrowser {
	#connection: CdpConnection;
	#stop: () => Promise<void>;

	constructor(connection: CdpConnection, stop: () => Promise<void> = async () => {}) {
		this.#connection = connection;
		this.#stop = stop;
	}

	async newContext(options: CdpContextOptions = {}) {
		const c = this.#connection;
		const { browserContextId } = await c.send("Target.createBrowserContext");
		const state =
			typeof options.storageState === "string"
				? JSON.parse(readFileSync(options.storageState, "utf8"))
				: options.storageState;
		if (state?.cookies.length)
			await c.send("Storage.setCookies", { cookies: state.cookies, browserContextId });
		return {
			newPage: async () => {
				const { targetId } = await c.send("Target.createTarget", {
					url: "about:blank",
					browserContextId,
				});
				const { sessionId } = await c.send("Target.attachToTarget", { targetId, flatten: true });
				const session = c.session(sessionId);
				const page = new CdpPage(session, targetId, {
					touch: options.hasTouch === true,
					colorScheme: options.colorScheme,
				});
				await page.start(options.viewport ?? { width: 1280, height: 720 });
				if (state?.origins.length)
					await page.addInitScript((origins: Origin[]) => {
						for (const o of origins)
							if (o.origin === location.origin)
								for (const { name, value } of o.localStorage)
									if (localStorage.getItem(name) === null) localStorage.setItem(name, value);
					}, state.origins);
				// A session apart from the page's own, whose request interception comes and goes (`scoped-headers.ts`).
				return Object.assign(page, {
					newSession: async () => {
						const own = await c.send("Target.attachToTarget", { targetId, flatten: true });
						return c.session(own.sessionId);
					},
				});
			},
			storageState: async () => ({
				cookies: (await c.send("Storage.getCookies", { browserContextId })).cookies as unknown[],
				origins: [] as unknown[],
			}),
			close: async () => {
				await c.send("Target.disposeBrowserContext", { browserContextId });
			},
		};
	}

	/** A page in a context of its own, as Playwright's `browser.newPage()`. */
	async newPage(): Promise<CdpPage> {
		return (await this.newContext()).newPage();
	}

	async close(): Promise<void> {
		this.#connection.close();
		await this.#stop();
	}
}

const LOOPBACK = /^(localhost|127(\.\d+){3}|\[::1\])$/;

/** True for an `http(s)` or `ws(s)` address of this machine. */
export function isLocalAddress(address: string): boolean {
	const url = URL.parse(address);
	return !!url && /^(https?|wss?):$/.test(url.protocol) && LOOPBACK.test(url.hostname);
}

/** `http://127.0.0.1:9222` or a `ws://` address of a browser started with `--remote-debugging-port`. */
export async function connectChrome(
	address: string,
	{ localOnly = false }: { localOnly?: boolean } = {}
): Promise<CdpBrowser> {
	const check = (url: string) => {
		if (localOnly && !isLocalAddress(url))
			throw new Error(`the browser at ${url} is not on this machine`);
	};
	check(address);
	if (/^wss?:/.test(address)) return new CdpBrowser(await CdpConnection.open(address));
	const info = new URL("/json/version", address);
	const r = await fetch(info, {
		signal: AbortSignal.timeout(5000),
		redirect: localOnly ? "error" : "follow",
	}).catch(() => null);
	if (!r?.ok)
		throw new Error(
			`no browser answers at ${info.href}: start it with --remote-debugging-port=${info.port || 9222} --user-data-dir=<a folder>`
		);
	const { webSocketDebuggerUrl } = (await r.json()) as { webSocketDebuggerUrl: string };
	check(webSocketDebuggerUrl);
	return new CdpBrowser(await CdpConnection.open(webSocketDebuggerUrl));
}
