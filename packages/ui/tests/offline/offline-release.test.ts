import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, jest } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register({ url: "https://app.test/a" });
afterAll(() => GlobalRegistrator.unregister());

const {
	claimChunkReload,
	clearFormDirty,
	isChunkLoadError,
	isFormDirty,
	recoverFromChunkErrors,
	releaseWatch,
} = await import("../../src/lib/offline/release.svelte.js");

/**
 * #1112: after a deploy the app announces the new version, never reloads over a dirty form and recovers from a
 * missing chunk with one reload per session.
 */

const memory = () => {
	const data = new Map<string, string>();
	return {
		getItem: (k: string) => data.get(k) ?? null,
		setItem: (k: string, v: string) => void data.set(k, v),
	};
};

const type = (el: Element) => el.dispatchEvent(new Event("input", { bubbles: true }));
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
	document.body.innerHTML = "";
	clearFormDirty();
});
afterEach(() => jest.useRealTimers());

describe("isChunkLoadError (#1112)", () => {
	it("recognises the messages browsers and bundlers give a missing chunk", () => {
		for (const message of [
			"Failed to fetch dynamically imported module: https://app.test/_app/immutable/nodes/3.abc.js",
			"error loading dynamically imported module",
			"Importing a module script failed.",
			"Loading chunk 42 failed.",
			"Unable to preload CSS for /_app/immutable/assets/0.css",
		])
			expect(isChunkLoadError(new TypeError(message)), message).toBe(true);
		expect(isChunkLoadError({ name: "ChunkLoadError" })).toBe(true);
		expect(isChunkLoadError("Failed to fetch dynamically imported module")).toBe(true);
	});

	it("leaves every other error alone", () => {
		expect(isChunkLoadError(new Error("Cannot read properties of undefined"))).toBe(false);
		expect(isChunkLoadError(new TypeError("Failed to fetch"))).toBe(false);
		expect(isChunkLoadError(null)).toBe(false);
		expect(isChunkLoadError(undefined)).toBe(false);
	});
});

describe("claimChunkReload (#1112)", () => {
	it("is true once per session and false after", () => {
		const storage = memory();
		expect(claimChunkReload(storage)).toBe(true);
		expect(claimChunkReload(storage)).toBe(false);
	});

	it("is false where session storage is blocked, so a reload loop cannot start", () => {
		const blocked = {
			getItem() {
				throw new DOMException("denied", "SecurityError");
			},
			setItem() {
				throw new DOMException("denied", "SecurityError");
			},
		};
		expect(claimChunkReload(blocked)).toBe(false);
	});
});

describe("recoverFromChunkErrors (#1112)", () => {
	const chunkError = () => new TypeError("Failed to fetch dynamically imported module: /x.js");
	const preloadError = (payload: unknown) => {
		const event = new Event("vite:preloadError", { cancelable: true });
		Object.assign(event, { payload });
		window.dispatchEvent(event);
		return event;
	};

	it("reloads once; a second chunk error in the same session does not reload again", () => {
		let reloads = 0;
		const stop = recoverFromChunkErrors({ reload: () => reloads++, storage: memory() });
		const first = preloadError(chunkError());
		expect(reloads).toBe(1);
		expect(first.defaultPrevented).toBe(true);
		const second = preloadError(chunkError());
		expect(reloads).toBe(1);
		// Not ours any more: the error surfaces instead of being swallowed.
		expect(second.defaultPrevented).toBe(false);
		stop();
	});

	it("reloads for a rejected dynamic import as well", () => {
		let reloads = 0;
		const stop = recoverFromChunkErrors({ reload: () => reloads++, storage: memory() });
		const event = new Event("unhandledrejection");
		Object.assign(event, { reason: chunkError() });
		window.dispatchEvent(event);
		expect(reloads).toBe(1);
		stop();
	});

	it("ignores errors that are not a missing chunk", () => {
		let reloads = 0;
		const stop = recoverFromChunkErrors({ reload: () => reloads++, storage: memory() });
		preloadError(new Error("boom"));
		expect(reloads).toBe(0);
		stop();
	});

	it("does not reload over unsaved edits: it tells the app instead, and keeps the claim", () => {
		document.body.innerHTML = `<form><input name="a"></form>`;
		type(document.querySelector("input") as Element);
		let reloads = 0;
		let blocked = 0;
		const storage = memory();
		const stop = recoverFromChunkErrors({
			reload: () => reloads++,
			onBlocked: () => blocked++,
			storage,
		});
		preloadError(chunkError());
		expect(reloads).toBe(0);
		expect(blocked).toBe(1);
		expect(claimChunkReload(storage)).toBe(true);
		stop();
	});

	it("stops listening when stopped", () => {
		let reloads = 0;
		recoverFromChunkErrors({ reload: () => reloads++, storage: memory() })();
		preloadError(chunkError());
		expect(reloads).toBe(0);
	});
});

describe("isFormDirty (#1112)", () => {
	it("is false until the user types, true after, false again once the form is submitted", () => {
		document.body.innerHTML = `<form><input name="a"></form>`;
		const form = document.querySelector("form") as HTMLFormElement;
		expect(isFormDirty()).toBe(false);
		type(form.querySelector("input") as Element);
		expect(isFormDirty()).toBe(true);
		form.dispatchEvent(new Event("submit", { bubbles: true }));
		expect(isFormDirty()).toBe(false);
	});

	it("a form that leaves the page is no longer dirty", () => {
		document.body.innerHTML = `<form><textarea></textarea></form>`;
		type(document.querySelector("textarea") as Element);
		expect(isFormDirty()).toBe(true);
		document.body.innerHTML = "";
		expect(isFormDirty()).toBe(false);
	});

	it("honours data-ca-dirty for a field the browser cannot see", () => {
		document.body.innerHTML = `<div data-ca-dirty></div>`;
		expect(isFormDirty()).toBe(true);
		document.body.innerHTML = `<div data-ca-dirty="false"></div>`;
		expect(isFormDirty()).toBe(false);
	});
});

/** A service worker registration the test drives by hand. */
function fakeRegistration(opts: { waiting?: boolean } = {}) {
	const reg = Object.assign(new EventTarget(), {
		updates: 0,
		waiting: opts.waiting
			? {
					posted: [] as unknown[],
					postMessage(m: unknown) {
						this.posted.push(m);
					},
				}
			: null,
		installing: null as null | (EventTarget & { state: string }),
		update() {
			reg.updates++;
			return Promise.resolve();
		},
	});
	return reg;
}

function fakeContainer(controlled: boolean) {
	const container = Object.assign(new EventTarget(), {
		controller: controlled ? {} : null,
		getRegistration: async () => undefined,
	});
	Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: container });
	return container;
}

describe("releaseWatch (#1112)", () => {
	let watch: ReturnType<typeof releaseWatch> | undefined;
	afterEach(() => {
		watch?.stop();
		watch = undefined;
	});

	it("asks the worker for an update on start, when the tab becomes visible and when the network returns", async () => {
		fakeContainer(true);
		const reg = fakeRegistration();
		watch = releaseWatch({ registration: reg as never, recoverChunks: false });
		await flush();
		expect(reg.updates).toBe(1);
		document.dispatchEvent(new Event("visibilitychange"));
		await flush();
		expect(reg.updates).toBe(2);
		window.dispatchEvent(new Event("online"));
		await flush();
		expect(reg.updates).toBe(3);
	});

	it("checks again every 30 minutes", async () => {
		fakeContainer(true);
		const reg = fakeRegistration();
		jest.useFakeTimers();
		watch = releaseWatch({ registration: reg as never, recoverChunks: false });
		await Promise.resolve();
		const before = reg.updates;
		jest.advanceTimersByTime(30 * 60_000);
		await Promise.resolve();
		await Promise.resolve();
		expect(reg.updates).toBe(before + 1);
	});

	it("is ready when a worker is already waiting under an active one", async () => {
		fakeContainer(true);
		watch = releaseWatch({
			registration: fakeRegistration({ waiting: true }) as never,
			recoverChunks: false,
		});
		await flush();
		expect(watch.ready).toBe(true);
	});

	it("becomes ready when a new worker finishes installing under an active one", async () => {
		fakeContainer(true);
		const reg = fakeRegistration();
		watch = releaseWatch({ registration: reg as never, recoverChunks: false });
		await flush();
		expect(watch.ready).toBe(false);
		const worker = Object.assign(new EventTarget(), { state: "installing" });
		reg.installing = worker;
		reg.dispatchEvent(new Event("updatefound"));
		worker.state = "installed";
		worker.dispatchEvent(new Event("statechange"));
		expect(watch.ready).toBe(true);
	});

	it("announces nothing for the very first install, when no worker controls the page", async () => {
		fakeContainer(false);
		const reg = fakeRegistration();
		watch = releaseWatch({ registration: reg as never, recoverChunks: false });
		await flush();
		const worker = Object.assign(new EventTarget(), { state: "installing" });
		reg.installing = worker;
		reg.dispatchEvent(new Event("updatefound"));
		worker.state = "installed";
		worker.dispatchEvent(new Event("statechange"));
		expect(watch.ready).toBe(false);
	});

	it("is ready when the poll says a newer build is out, for an app with no worker", async () => {
		fakeContainer(false);
		watch = releaseWatch({ registration: undefined, poll: () => true, recoverChunks: false });
		await flush();
		expect(watch.ready).toBe(true);
	});

	it("apply swaps the waiting worker and reloads once it controls the page", async () => {
		const container = fakeContainer(true);
		const reg = fakeRegistration({ waiting: true });
		let reloads = 0;
		watch = releaseWatch({
			registration: reg as never,
			reload: () => reloads++,
			recoverChunks: false,
		});
		await flush();
		expect(await watch.apply()).toBe("reloading");
		expect(reg.waiting?.posted).toEqual([{ type: "SKIP_WAITING" }]);
		expect(reloads).toBe(0);
		container.dispatchEvent(new Event("controllerchange"));
		expect(reloads).toBe(1);
	});

	it("apply does nothing over a dirty form until forced", async () => {
		const container = fakeContainer(true);
		const reg = fakeRegistration({ waiting: true });
		let reloads = 0;
		document.body.innerHTML = `<form><input></form>`;
		type(document.querySelector("input") as Element);
		watch = releaseWatch({
			registration: reg as never,
			reload: () => reloads++,
			recoverChunks: false,
		});
		await flush();
		expect(watch.dirty).toBe(true);
		expect(await watch.apply()).toBe("blocked");
		expect(reg.waiting?.posted).toEqual([]);
		expect(await watch.apply({ force: true })).toBe("reloading");
		container.dispatchEvent(new Event("controllerchange"));
		expect(reloads).toBe(1);
	});

	it("apply reloads straight away when no worker is waiting", async () => {
		fakeContainer(false);
		let reloads = 0;
		watch = releaseWatch({
			registration: undefined,
			poll: () => true,
			reload: () => reloads++,
			recoverChunks: false,
		});
		await flush();
		expect(await watch.apply()).toBe("reloading");
		expect(reloads).toBe(1);
	});

	it("a chunk error over a dirty form shows the notice instead of reloading", async () => {
		fakeContainer(false);
		document.body.innerHTML = `<form><input></form>`;
		type(document.querySelector("input") as Element);
		let reloads = 0;
		watch = releaseWatch({ registration: undefined, reload: () => reloads++ });
		const event = new Event("vite:preloadError", { cancelable: true });
		Object.assign(event, {
			payload: new TypeError("Failed to fetch dynamically imported module: /a.js"),
		});
		window.dispatchEvent(event);
		expect(reloads).toBe(0);
		expect(watch.ready).toBe(true);
	});

	it("stop removes its listeners", async () => {
		fakeContainer(true);
		const reg = fakeRegistration();
		watch = releaseWatch({ registration: reg as never, recoverChunks: false });
		await flush();
		watch.stop();
		const seen = reg.updates;
		window.dispatchEvent(new Event("online"));
		await flush();
		expect(reg.updates).toBe(seen);
	});
});

describe("the chunk reload claim expires (#2344)", () => {
	const claimed = (ago: number) => {
		const storage = memory();
		storage.setItem("ca-chunk-reload", String(Date.now() - ago));
		return storage;
	};
	const fail = () => {
		const event = new Event("vite:preloadError", { cancelable: true });
		Object.assign(event, { payload: new TypeError("Importing a module script failed.") });
		window.dispatchEvent(event);
	};

	it("reloads again after the window, once, and not inside it", () => {
		let reloads = 0;
		for (const ago of [60_000, 601_000]) {
			const stop = recoverFromChunkErrors({
				reload: () => reloads++,
				storage: claimed(ago),
				claimWindowMs: 600_000,
			});
			fail();
			fail();
			stop();
		}
		expect(reloads).toBe(1);
	});

	it("releaseWatch takes the window", () => {
		sessionStorage.setItem("ca-chunk-reload", String(Date.now() - 601_000));
		let reloads = 0;
		fakeContainer(false);
		const watch = releaseWatch({ reload: () => reloads++, claimWindowMs: 600_000 });
		fail();
		watch.stop();
		sessionStorage.clear();
		expect(reloads).toBe(1);
	});
});

describe("releaseWatch autoApply (#2594)", () => {
	let visibility: DocumentVisibilityState = "visible";
	beforeAll(() => {
		Object.defineProperty(document, "visibilityState", {
			configurable: true,
			get: () => visibility,
		});
	});
	afterAll(() => delete (document as { visibilityState?: unknown }).visibilityState);

	/** Lets the lazy chunk load and the pending promises run, whatever the fake clock says. */
	const settle = async () => {
		for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
	};
	const hide = async (state: DocumentVisibilityState = "hidden") => {
		visibility = state;
		document.dispatchEvent(new Event("visibilitychange"));
		await settle();
	};

	let reloads = 0;
	let answer: boolean | "required" = true;
	const stops: (() => void)[] = [];
	const watch = async (options: Parameters<typeof releaseWatch>[0] = {}) => {
		const release = releaseWatch({
			poll: () => answer,
			reload: () => reloads++,
			recoverChunks: false,
			...options,
		});
		stops.push(release.stop);
		await settle();
		return release;
	};

	// The lazy chunk, loaded once so that `settle` only waits for promises.
	beforeAll(() => import("../../src/lib/offline/auto-apply.svelte.js"));

	beforeEach(() => {
		visibility = "visible";
		reloads = 0;
		answer = true;
		document.body.innerHTML = "";
		sessionStorage.clear();
		clearFormDirty();
	});
	afterEach(() => {
		for (const stop of stops.splice(0)) stop();
		jest.useRealTimers();
	});

	it("changes nothing without the option", async () => {
		await watch();
		await hide();
		expect(reloads).toBe(0);
	});

	it("reloads a hidden tab exactly once, and again only for a later version", async () => {
		await watch({ autoApply: ["hidden"] });
		expect(reloads).toBe(0);
		await hide();
		await hide("visible");
		await hide();
		expect(reloads).toBe(1);
		// The reloaded page still hears "newer" (a stale cache): no loop.
		stops.splice(0).forEach((stop) => stop());
		await watch({ autoApply: ["hidden"] });
		await hide();
		expect(reloads).toBe(1);
		// A check that finds this build current frees the claim: the next version is taken too.
		stops.splice(0).forEach((stop) => stop());
		answer = false;
		await watch({ autoApply: ["hidden"] });
		stops.splice(0).forEach((stop) => stop());
		answer = true;
		visibility = "visible";
		await watch({ autoApply: ["hidden"] });
		await hide();
		expect(reloads).toBe(2);
	});

	it("never reloads over typed input, unsaved state, an open dialog or a playing video", async () => {
		const blockers = [
			`<form><input name="a"></form>`,
			`<div data-ca-dirty></div>`,
			`<dialog open></dialog>`,
			`<div role="dialog" aria-modal="true"></div>`,
			`<video></video>`,
		];
		for (const html of blockers) {
			document.body.innerHTML = html;
			const video = document.querySelector("video");
			if (video) Object.defineProperty(video, "paused", { get: () => false });
			await watch({ autoApply: ["hidden"] });
			document.querySelector("input")?.dispatchEvent(new Event("input", { bubbles: true }));
			await hide();
			expect(reloads, html).toBe(0);
			await hide("visible");
			stops.splice(0).forEach((stop) => stop());
			clearFormDirty();
		}
	});

	it("leaves a required update to its dialog", async () => {
		answer = "required";
		await watch({ autoApply: ["hidden", "idle"], graceMs: 60_000 });
		await hide();
		expect(reloads).toBe(0);
	});

	it("reloads on a navigation to another path, not on a query change", async () => {
		await watch({ autoApply: ["navigation"] });
		history.pushState(null, "", "/a?tab=2");
		dispatchEvent(new PopStateEvent("popstate"));
		await settle();
		expect(reloads).toBe(0);
		history.pushState(null, "", "/b");
		dispatchEvent(new PopStateEvent("popstate"));
		await settle();
		expect(reloads).toBe(1);
		history.pushState(null, "", "/a");
	});

	it("reloads when idle for five minutes, and input starts the wait again", async () => {
		jest.useFakeTimers();
		await watch({ autoApply: ["idle"] });
		jest.advanceTimersByTime(4 * 60_000);
		dispatchEvent(new Event("pointerdown"));
		jest.advanceTimersByTime(4 * 60_000);
		await settle();
		expect(reloads).toBe(0);
		jest.advanceTimersByTime(60_000);
		await settle();
		expect(reloads).toBe(1);
	});
});
