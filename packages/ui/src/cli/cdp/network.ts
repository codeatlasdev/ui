// Navigation, requests and what broke on a page: the event half of `CdpPage` (#2216).
import type { CdpSession } from "./connection.ts";
import { errorOf, text } from "./remote.ts";

type Handler = (event: never) => void;
type RouteHandler = (route: {
	request(): { method(): string; url(): string; isNavigationRequest(): boolean; frame(): unknown };
	fulfill(options: { status: number }): Promise<void>;
	abort(): Promise<void>;
	continue(): Promise<void>;
}) => unknown;
const LEVEL: Record<string, string> = { warning: "warning", error: "error", assert: "assert" };
export class NetworkEvents {
	protected session: CdpSession;
	#frame: string;
	#url = "about:blank";
	#handlers = new Map<string, Handler[]>();
	#route: RouteHandler | undefined;
	#requests = new Map<string, string>();
	/** The lifecycle events of the document being loaded, by loader, and who waits for one. */
	#reached = new Set<string>();
	#waiting: { key: string; resolve(): void }[] = [];
	#status = new Map<string, number>();
	#loader = "";

	constructor(session: CdpSession, frame: string) {
		this.session = session;
		this.#frame = frame;
	}

	on(event: string, handler: Handler): void {
		this.#handlers.set(event, [...(this.#handlers.get(event) ?? []), handler]);
	}
	#emit(event: string, value: unknown) {
		for (const h of this.#handlers.get(event) ?? []) h(value as never);
	}

	url = () => this.#url;
	mainFrame = () => this.#frame;

	protected async listen(): Promise<void> {
		const s = this.session;
		s.on("Page.lifecycleEvent", (e) => {
			if (e.frameId !== this.#frame) return;
			const key = `${e.loaderId} ${e.name}`;
			this.#reached.add(key);
			for (const w of this.#waiting) if (w.key === key) w.resolve();
		});
		s.on("Page.frameNavigated", ({ frame }) => {
			if (frame.id === this.#frame) this.#url = frame.url;
		});
		s.on("Page.navigatedWithinDocument", (e) => {
			if (e.frameId === this.#frame) this.#url = e.url;
		});
		s.on("Inspector.targetCrashed", () => this.#emit("crash", undefined));
		s.on("Network.requestWillBeSent", (e) => {
			this.#requests.set(e.requestId, e.request.url);
			this.#emit("request", { url: () => e.request.url, method: () => e.request.method });
		});
		s.on("Network.responseReceived", ({ type, frameId, loaderId, response }) => {
			if (type === "Document" && frameId === this.#frame)
				this.#status.set(loaderId, response.status);
			this.#emit("response", { url: () => response.url, status: () => response.status });
		});
		s.on("Network.loadingFailed", (e) => {
			const url = this.#requests.get(e.requestId);
			if (url)
				this.#emit("requestfailed", {
					url: () => url,
					failure: () => ({ errorText: e.errorText }),
				});
		});
		s.on("Runtime.consoleAPICalled", (e) => {
			const at = e.stackTrace?.callFrames[0];
			this.#emit("console", {
				type: () => LEVEL[e.type] ?? e.type,
				text: () => e.args.map(text).join(" "),
				location: () => ({
					url: at?.url ?? "",
					lineNumber: at?.lineNumber ?? 0,
					columnNumber: at?.columnNumber ?? 0,
				}),
			});
		});
		s.on("Runtime.exceptionThrown", ({ exceptionDetails: d }) =>
			this.#emit("pageerror", errorOf(d))
		);
		s.on("Fetch.requestPaused", (e) => {
			const { requestId } = e;
			const go = () => s.send("Fetch.continueRequest", { requestId }).catch(() => {});
			if (!this.#route) return void go();
			void this.#route({
				request: () => ({
					method: () => e.request.method,
					url: () => e.request.url,
					isNavigationRequest: () => e.resourceType === "Document",
					frame: () => e.frameId,
				}),
				fulfill: ({ status }) =>
					s.send("Fetch.fulfillRequest", { requestId, responseCode: status }).catch(() => {}),
				abort: () =>
					s.send("Fetch.failRequest", { requestId, errorReason: "Aborted" }).catch(() => {}),
				continue: go,
			});
		});
		await s.send("Page.enable");
		await s.send("Page.setLifecycleEventsEnabled", { enabled: true });
		await s.send("Runtime.enable");
		await s.send("Network.enable");
	}

	async goto(
		url: string,
		options: { waitUntil?: string; timeout?: number } = {}
	): Promise<{ status(): number } | null> {
		const { loaderId, errorText } = await this.session.send("Page.navigate", { url });
		if (errorText) throw new Error(`${errorText} at ${url}`);
		if (!loaderId) return null; // the same document: a hash
		this.#loader = loaderId;
		const state = options.waitUntil === "networkidle" ? "networkidle" : "load";
		await this.waitForLoadState(state, { timeout: options.timeout });
		const status = this.#status.get(loaderId);
		return status === undefined ? null : { status: () => status };
	}

	async waitForLoadState(
		state: string,
		{ timeout = 30_000 }: { timeout?: number } = {}
	): Promise<void> {
		const key = `${this.#loader} ${state === "networkidle" ? "networkIdle" : "load"}`;
		if (this.#reached.has(key)) return;
		let timer: ReturnType<typeof setTimeout> | undefined;
		await new Promise<void>((resolve, reject) => {
			this.#waiting.push({ key, resolve });
			timer = setTimeout(
				() => reject(new Error(`Timeout ${timeout}ms exceeded waiting for ${state}`)),
				timeout
			);
		}).finally(() => clearTimeout(timer));
	}

	async route(_: string, handler: RouteHandler): Promise<void> {
		this.#route = handler;
		await this.session.send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
	}
	async unroute(_: string): Promise<void> {
		this.#route = undefined;
		await this.session.send("Fetch.disable");
	}
}
