import { afterAll, afterEach, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const { createWarmOnIdle } = await import("../../src/lib/actions/warm-on-idle.js");

/**
 * #1118: the likely next routes load when the browser is idle, never while a finger is down, never with
 * Save-Data. `requestIdleCallback` is a queue the test runs by hand.
 */

let idle: { run: () => void; cancelled: boolean }[] = [];
const runIdle = () => {
	const next = idle.find((j) => !j.cancelled);
	if (!next) return false;
	next.cancelled = true;
	next.run();
	return true;
};
const settle = () => new Promise((r) => setTimeout(r, 0));

function setConnection(value: unknown) {
	Object.defineProperty(navigator, "connection", { configurable: true, value });
}

let node: HTMLElement;
let loaded: string[][] = [];
let destroy: (() => void) | undefined;

function mount(routes: readonly string[]) {
	const warm = createWarmOnIdle(async (r) => void loaded.push([r]));
	const action = warm(node, routes) as {
		update?: (r: readonly string[]) => void;
		destroy?: () => void;
	};
	destroy = action.destroy;
	return action;
}

beforeEach(() => {
	idle = [];
	loaded = [];
	node = document.createElement("div");
	setConnection(undefined);
	(globalThis as Record<string, unknown>).requestIdleCallback = (run: () => void) => {
		idle.push({ run, cancelled: false });
		return idle.length - 1;
	};
	(globalThis as Record<string, unknown>).cancelIdleCallback = (h: number) => {
		if (idle[h]) idle[h].cancelled = true;
	};
});
afterEach(() => {
	destroy?.();
	destroy = undefined;
});

describe("warmOnIdle (#1118)", () => {
	it("loads nothing until the browser is idle", () => {
		mount(["/orders", "/customers"]);
		expect(loaded).toEqual([]);
	});

	it("loads the listed routes once the browser is idle, one at a time", async () => {
		mount(["/orders", "/customers"]);
		runIdle();
		await settle();
		expect(loaded).toEqual([["/orders"]]);
		runIdle();
		await settle();
		expect(loaded).toEqual([["/orders"], ["/customers"]]);
		expect(runIdle()).toBe(false);
	});

	it("never loads a route twice", async () => {
		const action = mount(["/orders"]);
		runIdle();
		await settle();
		action.update?.(["/orders", "/invoices"]);
		while (runIdle()) await settle();
		expect(loaded).toEqual([["/orders"], ["/invoices"]]);
	});

	it("does not load while a finger is down, and resumes once it lifts", async () => {
		mount(["/orders"]);
		window.dispatchEvent(new Event("pointerdown"));
		expect(runIdle()).toBe(false);
		window.dispatchEvent(new Event("pointerup"));
		runIdle();
		await settle();
		expect(loaded).toEqual([["/orders"]]);
	});

	it("a new route list given during a touch waits for the finger to lift", () => {
		const action = mount(["/orders"]);
		window.dispatchEvent(new Event("pointerdown"));
		action.update?.(["/orders", "/customers"]);
		expect(runIdle()).toBe(false);
	});

	it("a touch that starts while it waits for idle holds the load back", async () => {
		mount(["/orders"]);
		window.dispatchEvent(new Event("pointerdown"));
		const job = idle[0];
		job.cancelled = false;
		job.run();
		await settle();
		expect(loaded).toEqual([]);
	});

	it("a cancelled touch counts as lifted", async () => {
		mount(["/orders"]);
		window.dispatchEvent(new Event("pointerdown"));
		window.dispatchEvent(new Event("pointercancel"));
		runIdle();
		await settle();
		expect(loaded).toEqual([["/orders"]]);
	});

	it("does not load with Save-Data on", () => {
		setConnection({ saveData: true });
		mount(["/orders"]);
		expect(runIdle()).toBe(false);
		expect(loaded).toEqual([]);
	});

	it("does not load on a 2G connection", () => {
		setConnection({ effectiveType: "2g" });
		mount(["/orders"]);
		expect(runIdle()).toBe(false);
	});

	it("a failing loader does not stop the next route", async () => {
		const warm = createWarmOnIdle(async (r) => {
			loaded.push([r]);
			if (r === "/orders") throw new Error("offline");
		});
		destroy = (warm(node, ["/orders", "/customers"]) as { destroy: () => void }).destroy;
		runIdle();
		await settle();
		runIdle();
		await settle();
		expect(loaded).toEqual([["/orders"], ["/customers"]]);
	});

	it("stops when destroyed", () => {
		mount(["/orders"]);
		destroy?.();
		destroy = undefined;
		expect(runIdle()).toBe(false);
		expect(loaded).toEqual([]);
	});

	it("takes the options form with a timeout", () => {
		const warm = createWarmOnIdle(async () => {});
		const seen: unknown[] = [];
		(globalThis as Record<string, unknown>).requestIdleCallback = (
			_run: () => void,
			o: unknown
		) => (seen.push(o), 1);
		destroy = (warm(node, { routes: ["/a"], timeout: 500 }) as { destroy: () => void }).destroy;
		expect(seen).toEqual([{ timeout: 500 }]);
	});
});
