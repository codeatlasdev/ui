import { describe, expect, it } from "bun:test";
import { createDataCache, DATA_CACHE } from "../../src/lib/offline/worker-data.js";
import { createAppServiceWorker } from "../../src/lib/offline/worker.js";

/**
 * #1110: the app service worker. A fake `ServiceWorkerGlobalScope` records the listeners, an in-memory
 * `CacheStorage` keeps what the worker caches, and `net` is the network: a map of path to body, or `null`
 * when the device is offline.
 */
const ORIGIN = "https://app.test";

type Handler = (event: unknown) => void;
/** Every listener of each event type, in the order they were added, like a real worker scope. */
type Handlers = Map<string, Handler[]>;

class FakeCache {
	readonly entries = new Map<string, Response>();
	private href(input: string | { url: string }) {
		return new URL(typeof input === "string" ? input : input.url, ORIGIN).href;
	}
	async add(input: string) {
		const res = await net.fetch(input);
		if (!res.ok) throw new TypeError(`bad status ${res.status} for ${input}`);
		this.entries.set(this.href(input), res);
	}
	async put(request: { url: string }, response: Response) {
		this.entries.set(this.href(request), response);
	}
	async match(input: string | { url: string }) {
		return this.entries.get(this.href(input))?.clone();
	}
	async keys() {
		return [...this.entries.keys()].map((url) => ({ url }));
	}
	async delete(input: { url: string }) {
		return this.entries.delete(this.href(input));
	}
	paths() {
		return [...this.entries.keys()].map((u) => new URL(u).pathname).sort();
	}
}

const net = {
	calls: [] as string[],
	files: new Map<string, string>(),
	online: true,
	headers: new Map<string, Record<string, string>>(),
	status: new Map<string, number>(),
	async fetch(input: string | { url: string }) {
		net.calls.push(typeof input === "string" ? input : input.url);
		const url = new URL(typeof input === "string" ? input : input.url, ORIGIN);
		if (!net.online) throw new TypeError("Failed to fetch");
		const body = net.files.get(url.pathname);
		if (body === undefined) return new Response("nope", { status: 404 });
		const headers = net.headers.get(url.pathname);
		return new Response(body, { status: net.status.get(url.pathname) ?? 200, headers });
	},
};

function fakeScope(opts: { active?: boolean; stores?: Map<string, FakeCache> } = {}) {
	const handlers: Handlers = new Map();
	const stores = opts.stores ?? new Map<string, FakeCache>();
	const scope = {
		location: { origin: ORIGIN },
		registration: { active: opts.active ? {} : null },
		skipWaitingCalls: 0,
		claimCalls: 0,
		skipWaiting() {
			scope.skipWaitingCalls++;
			return Promise.resolve();
		},
		clients: {
			claim() {
				scope.claimCalls++;
				return Promise.resolve();
			},
		},
		fetch: (input: string | { url: string }) => net.fetch(input),
		caches: {
			async open(name: string) {
				const c = stores.get(name) ?? new FakeCache();
				stores.set(name, c);
				return c;
			},
			async keys() {
				return [...stores.keys()];
			},
			async delete(name: string) {
				return stores.delete(name);
			},
			async match(input: string | { url: string }, o?: { cacheName?: string }) {
				for (const [name, c] of stores) {
					if (o?.cacheName && name !== o.cacheName) continue;
					const hit = await c.match(input);
					if (hit) return hit;
				}
				return undefined;
			},
		},
		addEventListener(type: string, fn: Handler) {
			handlers.set(type, [...(handlers.get(type) ?? []), fn]);
		},
	};
	return { scope, stores, handlers };
}

/** Fires a lifecycle event and waits for what the worker passed to `waitUntil`. */
async function lifecycle(handlers: Handlers, type: "install" | "activate") {
	let pending: Promise<unknown> = Promise.resolve();
	for (const fn of handlers.get(type) ?? [])
		fn({ waitUntil: (p: Promise<unknown>) => (pending = p) });
	await pending;
}

async function message(handlers: Handlers, data: unknown) {
	let pending: Promise<unknown> = Promise.resolve();
	for (const fn of handlers.get("message") ?? [])
		fn({ data, waitUntil: (p: Promise<unknown>) => (pending = p) });
	await pending;
}

/** Fires a fetch event; `undefined` means the worker did not intercept it. */
async function fetchEvent(
	handlers: Handlers,
	path: string,
	init: { mode?: string; method?: string; destination?: string; origin?: string } = {},
	preloadResponse: Promise<Response | undefined> = Promise.resolve(undefined)
) {
	let answer: Promise<Response> | undefined;
	const url = `${init.origin ?? ORIGIN}${path}`;
	const request = {
		url,
		method: init.method ?? "GET",
		mode: init.mode ?? "no-cors",
		destination: init.destination ?? "",
	};
	// The first listener that calls respondWith answers, as in a real worker.
	for (const fn of handlers.get("fetch") ?? [])
		if (!answer)
			fn({ request, preloadResponse, respondWith: (p: Promise<Response>) => (answer = p) });
	return answer;
}

function reset() {
	net.online = true;
	net.calls = [];
	net.headers = new Map();
	net.status = new Map();
	net.files = new Map([
		["/offline", "OFFLINE PAGE"],
		["/app-shell", "APP SHELL"],
		["/a.js", "A"],
		["/b.js", "B"],
		["/icon-v3.png", "ICON"],
	]);
}

describe("createAppServiceWorker: install and update (#1110)", () => {
	it("keeps only the boot assets of the newest build after it activates", async () => {
		reset();
		const stores = new Map<string, FakeCache>();
		const n = fakeScope({ stores });
		createAppServiceWorker({ version: "N", precache: ["/a.js"], worker: n.scope as never });
		await lifecycle(n.handlers, "install");
		await lifecycle(n.handlers, "activate");
		expect([...stores.keys()]).toEqual(["ca-shell-N"]);

		const n1 = fakeScope({ stores, active: true });
		createAppServiceWorker({ version: "N+1", precache: ["/b.js"], worker: n1.scope as never });
		await lifecycle(n1.handlers, "install");
		expect([...stores.keys()].sort()).toEqual(["ca-shell-N", "ca-shell-N+1"]);
		await lifecycle(n1.handlers, "activate");
		expect([...stores.keys()]).toEqual(["ca-shell-N+1"]);
		expect(stores.get("ca-shell-N+1")?.paths()).toEqual(["/b.js", "/offline"]);
	});

	it("skips waiting only on the first install", async () => {
		reset();
		const first = fakeScope();
		createAppServiceWorker({ version: "1", worker: first.scope as never });
		await lifecycle(first.handlers, "install");
		expect(first.scope.skipWaitingCalls).toBe(1);

		const update = fakeScope({ active: true });
		createAppServiceWorker({ version: "2", worker: update.scope as never });
		await lifecycle(update.handlers, "install");
		expect(update.scope.skipWaitingCalls).toBe(0);
	});

	it("skips waiting when the page sends SKIP_WAITING", async () => {
		reset();
		const { scope, handlers } = fakeScope({ active: true });
		createAppServiceWorker({ version: "2", worker: scope as never });
		await message(handlers, { type: "SKIP_WAITING" });
		expect(scope.skipWaitingCalls).toBe(1);
		await message(handlers, { type: "OTHER" });
		expect(scope.skipWaitingCalls).toBe(1);
	});

	it("one asset that fails to download does not abort the install", async () => {
		reset();
		const { scope, handlers, stores } = fakeScope();
		const warn = console.warn;
		const warned: unknown[][] = [];
		console.warn = (...a: unknown[]) => void warned.push(a);
		try {
			createAppServiceWorker({
				version: "1",
				precache: ["/a.js", "/missing.js"],
				worker: scope as never,
			});
			await lifecycle(handlers, "install");
		} finally {
			console.warn = warn;
		}
		expect(stores.get("ca-shell-1")?.paths()).toEqual(["/a.js", "/offline"]);
		expect(JSON.stringify(warned)).toContain("/missing.js");
	});

	it("aborts the install when the offline page cannot be cached", async () => {
		reset();
		net.files.delete("/offline");
		const { scope, handlers } = fakeScope();
		createAppServiceWorker({ version: "1", worker: scope as never });
		await expect(lifecycle(handlers, "install")).rejects.toThrow();
		expect(scope.skipWaitingCalls).toBe(0);
	});
});

describe("createAppServiceWorker: navigations (#1110)", () => {
	async function installed(options: { shell?: string; offlineUrl?: string } = {}) {
		reset();
		const s = fakeScope();
		createAppServiceWorker({ version: "1", worker: s.scope as never, ...options });
		await lifecycle(s.handlers, "install");
		await lifecycle(s.handlers, "activate");
		return s;
	}

	it("goes to the network first and answers with the page", async () => {
		const { handlers } = await installed();
		net.files.set("/clientes", "CLIENTES");
		const res = await fetchEvent(handlers, "/clientes", { mode: "navigate" });
		expect(await res?.text()).toBe("CLIENTES");
	});

	it("offline, after CLEAR_USER_CACHES, a navigation still gets the offline page", async () => {
		const { handlers, stores } = await installed();
		stores.set("app-user-data", new FakeCache());
		await message(handlers, { type: "CLEAR_USER_CACHES" });
		expect([...stores.keys()]).toEqual(["ca-shell-1"]);
		net.online = false;
		const res = await fetchEvent(handlers, "/clientes", { mode: "navigate" });
		expect(await (await res)?.text()).toBe("OFFLINE PAGE");
	});

	it("offline, with the shell cached, an inner route gets the shell with a 200", async () => {
		const { handlers } = await installed({ shell: "/app-shell" });
		net.online = false;
		const res = await await fetchEvent(handlers, "/clientes/42", { mode: "navigate" });
		expect(res?.status).toBe(200);
		expect(await res?.text()).toBe("APP SHELL");
	});

	it("offline, /login gets the offline page or the shell, never a network error", async () => {
		const plain = await installed();
		net.online = false;
		const a = await fetchEvent(plain.handlers, "/login", { mode: "navigate" });
		expect(await a?.text()).toBe("OFFLINE PAGE");
		const withShell = await installed({ shell: "/app-shell" });
		net.online = false;
		const b = await fetchEvent(withShell.handlers, "/login", { mode: "navigate" });
		expect(await b?.text()).toBe("APP SHELL");
	});
});

describe("createDataCache: user data offline (#1829)", () => {
	const setup = async (max?: number) => {
		reset();
		net.files.set("/app/trips", "TRIPS v1");
		const fake = fakeScope();
		createAppServiceWorker({ version: "1", worker: fake.scope as never });
		createDataCache({ match: ["/app/"], max, worker: fake.scope as never });
		await lifecycle(fake.handlers, "install");
		return fake;
	};

	it("goes to the network first, keeps the answer, and serves it when the network fails", async () => {
		const { handlers } = await setup();
		expect(await (await fetchEvent(handlers, "/app/trips"))?.text()).toBe("TRIPS v1");
		net.files.set("/app/trips", "TRIPS v2");
		expect(await (await fetchEvent(handlers, "/app/trips"))?.text()).toBe("TRIPS v2");
		net.online = false;
		expect(await (await fetchEvent(handlers, "/app/trips"))?.text()).toBe("TRIPS v2");
		// Never fetched while online: a network error, as without the worker.
		expect((await fetchEvent(handlers, "/app/never"))?.type).toBe("error");
		// Outside `match`, and navigations, stay with the app worker.
		expect(await fetchEvent(handlers, "/api/x")).toBeUndefined();
		expect(await (await fetchEvent(handlers, "/app/trips", { mode: "navigate" }))?.text()).toBe(
			"OFFLINE PAGE"
		);
	});

	it("keeps no error answer, and a sign-out clears the data while the offline page stays", async () => {
		const { handlers, stores } = await setup();
		await fetchEvent(handlers, "/app/trips");
		await fetchEvent(handlers, "/app/missing");
		expect(stores.get(DATA_CACHE)?.paths()).toEqual(["/app/trips"]);
		await message(handlers, { type: "CLEAR_USER_CACHES" });
		net.online = false;
		expect((await fetchEvent(handlers, "/app/trips"))?.type).toBe("error");
		expect(await (await fetchEvent(handlers, "/x", { mode: "navigate" }))?.text()).toBe(
			"OFFLINE PAGE"
		);
	});

	it("keeps at most max answers, the oldest go first", async () => {
		const { handlers, stores } = await setup(2);
		for (const p of ["a", "b", "c"]) {
			net.files.set(`/app/${p}`, p);
			await fetchEvent(handlers, `/app/${p}`);
		}
		expect(stores.get(DATA_CACHE)?.paths()).toEqual(["/app/b", "/app/c"]);
	});
});

describe("createAppServiceWorker: other requests (#1110)", () => {
	it("serves a precached asset from the cache and leaves API calls, other methods and other origins alone", async () => {
		reset();
		const { scope, handlers } = fakeScope();
		createAppServiceWorker({
			version: "1",
			precache: ["/a.js"],
			bypass: ["/api/", /^\/auth\//],
			worker: scope as never,
		});
		await lifecycle(handlers, "install");
		await lifecycle(handlers, "activate");
		net.online = false;
		const hit = await fetchEvent(handlers, "/a.js", { destination: "script" });
		expect(await hit?.text()).toBe("A");
		expect(await fetchEvent(handlers, "/api/orders", { destination: "script" })).toBeUndefined();
		expect(await fetchEvent(handlers, "/auth/me", { mode: "navigate" })).toBeUndefined();
		expect(await fetchEvent(handlers, "/orders")).toBeUndefined();
		expect(
			await fetchEvent(handlers, "/a.js", { destination: "script", method: "POST" })
		).toBeUndefined();
		expect(
			await fetchEvent(handlers, "/a.js", { destination: "script", origin: "https://cdn.test" })
		).toBeUndefined();
	});

	it("a precached asset whose download failed goes to the network and is kept from then on", async () => {
		reset();
		net.files.delete("/b.js");
		const { scope, handlers, stores } = fakeScope();
		createAppServiceWorker({ version: "1", precache: ["/b.js"], worker: scope as never });
		const warn = console.warn;
		console.warn = () => {};
		try {
			await lifecycle(handlers, "install");
		} finally {
			console.warn = warn;
		}
		net.files.set("/b.js", "B");
		const res = await fetchEvent(handlers, "/b.js", { destination: "script" });
		expect(await res?.text()).toBe("B");
		expect(stores.get("ca-assets-2")?.paths()).toEqual(["/b.js"]);
	});

	it("caches an asset on first use and serves it offline afterwards", async () => {
		reset();
		const { scope, handlers, stores } = fakeScope();
		createAppServiceWorker({ version: "1", worker: scope as never });
		await lifecycle(handlers, "install");
		const first = await fetchEvent(handlers, "/b.js", { destination: "script" });
		expect(await first?.text()).toBe("B");
		expect(stores.get("ca-assets-2")?.paths()).toEqual(["/b.js"]);
		net.online = false;
		const again = await fetchEvent(handlers, "/b.js", { destination: "script" });
		expect(await again?.text()).toBe("B");
	});

	it("never keeps more than 150 assets, the oldest go first", async () => {
		reset();
		for (let i = 0; i < 200; i++) net.files.set(`/chunk-${i}.js`, `C${i}`);
		const { scope, handlers, stores } = fakeScope();
		createAppServiceWorker({ version: "1", worker: scope as never });
		await lifecycle(handlers, "install");
		for (let i = 0; i < 200; i++)
			await fetchEvent(handlers, `/chunk-${i}.js`, { destination: "script" });
		const kept = stores.get("ca-assets-2")?.paths() ?? [];
		expect(kept.length).toBe(150);
		expect(kept).toContain("/chunk-199.js");
		expect(kept).not.toContain("/chunk-0.js");
	});

	it("keeps the cap given in maxAssets", async () => {
		reset();
		for (let i = 0; i < 10; i++) net.files.set(`/chunk-${i}.js`, `C${i}`);
		const { scope, handlers, stores } = fakeScope();
		createAppServiceWorker({ version: "1", maxAssets: 3, worker: scope as never });
		await lifecycle(handlers, "install");
		for (let i = 0; i < 10; i++)
			await fetchEvent(handlers, `/chunk-${i}.js`, { destination: "script" });
		expect(stores.get("ca-assets-2")?.paths()).toEqual([
			"/chunk-7.js",
			"/chunk-8.js",
			"/chunk-9.js",
		]);
	});

	it("a bypassed route never reaches the cache, even when its path looks like an asset", async () => {
		reset();
		net.files.set("/api/data.js", "D");
		const { scope, handlers, stores } = fakeScope();
		createAppServiceWorker({ version: "1", bypass: ["/api/"], worker: scope as never });
		await lifecycle(handlers, "install");
		expect(await fetchEvent(handlers, "/api/data.js", { destination: "script" })).toBeUndefined();
		expect(stores.get("ca-assets-2")).toBeUndefined();
	});

	it("drops a precache list over maxPrecache with a warning", async () => {
		reset();
		const { scope, handlers, stores } = fakeScope();
		const warn = console.warn;
		const warned: string[] = [];
		console.warn = (m: string) => void warned.push(m);
		try {
			createAppServiceWorker({
				version: "1",
				precache: ["/a.js", "/b.js", "/icon-v3.png"],
				maxPrecache: 2,
				worker: scope as never,
			});
			await lifecycle(handlers, "install");
		} finally {
			console.warn = warn;
		}
		expect(stores.get("ca-shell-1")?.paths()).toEqual(["/a.js", "/b.js", "/offline"]);
		expect(warned.join()).toContain("keeping the first 2");
	});
});

describe("createAppServiceWorker: navigation preload (#2398)", () => {
	async function preloading() {
		reset();
		const s = fakeScope();
		let enabled = 0;
		Object.assign(s.scope.registration, {
			navigationPreload: { enable: async () => void enabled++ },
		});
		createAppServiceWorker({ version: "1", bypass: ["/auth/"], worker: s.scope as never });
		await lifecycle(s.handlers, "install");
		await lifecycle(s.handlers, "activate");
		net.calls = [];
		return { ...s, enabled: () => enabled };
	}
	const nav = (handlers: Handlers, path: string, preload?: Promise<Response | undefined>) =>
		fetchEvent(handlers, path, { mode: "navigate" }, preload);

	it("enables it and answers a navigation from the preload, with no second request", async () => {
		const { handlers, enabled } = await preloading();
		expect(enabled()).toBe(1);
		const res = await nav(handlers, "/clientes", Promise.resolve(new Response("PRELOADED")));
		expect(await res?.text()).toBe("PRELOADED");
		expect(net.calls).toEqual([]);
	});

	it("a failed preload still gets the offline page", async () => {
		const { handlers } = await preloading();
		const res = await nav(handlers, "/clientes", Promise.reject(new TypeError("offline")));
		expect(await res?.text()).toBe("OFFLINE PAGE");
	});

	it("a bypassed navigation uses the preload too, so the server is asked once", async () => {
		const { handlers } = await preloading();
		const res = await nav(handlers, "/auth/callback", Promise.resolve(new Response("SIGNED IN")));
		expect(await res?.text()).toBe("SIGNED IN");
		expect(net.calls).toEqual([]);
	});

	it("without support, a bypassed navigation stays untouched", async () => {
		reset();
		const { scope, handlers } = fakeScope();
		createAppServiceWorker({ version: "1", bypass: ["/auth/"], worker: scope as never });
		await lifecycle(handlers, "activate");
		expect(await nav(handlers, "/auth/callback")).toBeUndefined();
	});
});

/** A worker with the app assets and a data cache over `/api/`, as `sign out` sees it. */
function signedIn() {
	reset();
	const fake = fakeScope({ active: true });
	createAppServiceWorker({ version: "1", worker: fake.scope as never });
	createDataCache({ match: ["/api/"], worker: fake.scope as never });
	return fake;
}
const clearCaches = (handlers: Handlers) => message(handlers, { type: "CLEAR_USER_CACHES" });
const image = async (handlers: Handlers, path: string) =>
	(await fetchEvent(handlers, path, { destination: "image" }))?.text();
const read = async (handlers: Handlers, path: string) => {
	const answer = await fetchEvent(handlers, path);
	return answer?.type === "error" ? null : answer?.text();
};

describe("what the worker keeps of one person", () => {
	it("a sign-out keeps only the app shell: the next person gets no picture of the last", async () => {
		const { handlers } = signedIn();
		await lifecycle(handlers, "install");
		net.files.set("/me/photo.png", "ANA");
		expect(await image(handlers, "/me/photo.png")).toBe("ANA");
		await clearCaches(handlers);
		net.files.set("/me/photo.png", "BIA");
		expect(await image(handlers, "/me/photo.png")).toBe("BIA");
		net.online = false;
		expect(await (await fetchEvent(handlers, "/x", { mode: "navigate" }))?.text()).toBe(
			"OFFLINE PAGE"
		);
	});

	it.each<[string, string]>([
		["cache-control", "private, max-age=600"],
		["cache-control", "no-store"],
		["vary", "Cookie"],
		["vary", "Accept-Encoding, Authorization"],
		["vary", "*"],
	])("never keeps an asset answered with %s: %s", async (name, value) => {
		const { handlers } = signedIn();
		net.files.set("/me/photo.png", "ANA");
		net.headers.set("/me/photo.png", { [name]: value });
		await image(handlers, "/me/photo.png");
		net.files.set("/me/photo.png", "BIA");
		expect(await image(handlers, "/me/photo.png")).toBe("BIA");
	});

	it("purges the assets an older worker kept", async () => {
		const { handlers, stores } = signedIn();
		stores.set("ca-assets", new FakeCache());
		await lifecycle(handlers, "activate");
		expect(stores.has("ca-assets")).toBe(false);
	});

	it.each(["/me/photo.png", "/api/me"])(
		"never keeps Set-Cookie or a non-200 at %s",
		async (path) => {
			for (const bad of ["cookie", "status"]) {
				const { handlers } = signedIn();
				net.files.set(path, "ANA");
				if (bad === "cookie") net.headers.set(path, { "set-cookie": "s=1" });
				else net.status.set(path, 203);
				const init = { destination: path.endsWith(".png") ? "image" : "" };
				await fetchEvent(handlers, path, init).then((a) => a);
				net.online = false;
				const again = await fetchEvent(handlers, path, init).catch(() => null);
				expect(again === null || again?.type === "error", bad).toBe(true);
			}
		}
	);

	it("never keeps an answer redirected to another origin", async () => {
		const { scope, handlers } = signedIn();
		scope.fetch = async () =>
			Object.defineProperties(new Response("EVIL"), {
				redirected: { value: true },
				url: { value: "https://evil.test/x" },
				clone: { value: () => new Response("EVIL") },
			});
		await read(handlers, "/api/me");
		scope.fetch = async () => Promise.reject(new TypeError("offline"));
		expect(await read(handlers, "/api/me")).toBeNull();
	});

	it("an expired session, then another sign-in that clears: nothing of the first is read", async () => {
		const { handlers } = signedIn();
		net.files.set("/api/me", "ANA");
		net.headers.set("/api/me", { "cache-control": "private, no-store" });
		expect(await read(handlers, "/api/me")).toBe("ANA");
		net.online = false;
		expect(await read(handlers, "/api/me")).toBe("ANA");
		// The session expires: no sign-out runs. Bia signs in and the app clears.
		await clearCaches(handlers);
		expect(await read(handlers, "/api/me")).toBeNull();
	});

	it.each(["/me/photo.png", "/api/me"])(
		"an answer in flight at sign-out is not kept: %s",
		async (path) => {
			const { scope, handlers, stores } = signedIn();
			let land = (_: Response) => {};
			scope.fetch = () => new Promise<Response>((r) => (land = r));
			const asked = fetchEvent(handlers, path, {
				destination: path.endsWith(".png") ? "image" : "",
			});
			await new Promise((r) => setTimeout(r, 0));
			await clearCaches(handlers);
			land(new Response("ANA"));
			await asked;
			expect([...stores.values()].flatMap((c) => c.paths())).toEqual([]);
		}
	);
});
