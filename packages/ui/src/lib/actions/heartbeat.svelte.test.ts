import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { heartbeat } from "./heartbeat.js";

// #1160: the presence ping. Fake timers go in before the action starts, the tab state is the document's own.
function tab(state: "visible" | "hidden") {
	Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
	Object.defineProperty(document, "hidden", { configurable: true, get: () => state === "hidden" });
	document.dispatchEvent(new Event("visibilitychange"));
}

let fetchSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
	vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
	fetchSpy = vi
		.spyOn(globalThis, "fetch")
		.mockImplementation(async () => new Response(null, { status: 204 }));
});
afterEach(() => {
	vi.useRealTimers();
	fetchSpy.mockRestore();
	delete (document as { visibilityState?: unknown }).visibilityState;
	delete (document as { hidden?: unknown }).hidden;
});

const node = () => document.createElement("div");

describe("heartbeat (#1160)", () => {
	it("beats at once and then every intervalMs, with a keepalive POST", async () => {
		const a = heartbeat(node(), { url: "/api/presence", intervalMs: 10_000 });
		expect(fetchSpy).toHaveBeenCalledTimes(1);
		expect(fetchSpy).toHaveBeenCalledWith(
			"/api/presence",
			expect.objectContaining({ method: "POST", keepalive: true })
		);
		await vi.advanceTimersByTimeAsync(30_000);
		expect(fetchSpy).toHaveBeenCalledTimes(4);
		a?.destroy?.();
	});

	it("a hidden tab sends nothing in 60 s", async () => {
		tab("hidden");
		const a = heartbeat(node(), { url: "/api/presence", intervalMs: 5_000 });
		await vi.advanceTimersByTimeAsync(60_000);
		expect(fetchSpy).not.toHaveBeenCalled();
		a?.destroy?.();
	});

	it("hiding the tab stops it; showing it beats at once and carries on", async () => {
		const a = heartbeat(node(), { url: "/api/presence", intervalMs: 10_000 });
		await vi.advanceTimersByTimeAsync(10_000);
		expect(fetchSpy).toHaveBeenCalledTimes(2);
		tab("hidden");
		await vi.advanceTimersByTimeAsync(60_000);
		expect(fetchSpy).toHaveBeenCalledTimes(2);
		tab("visible");
		expect(fetchSpy).toHaveBeenCalledTimes(3);
		await vi.advanceTimersByTimeAsync(10_000);
		expect(fetchSpy).toHaveBeenCalledTimes(4);
		a?.destroy?.();
	});

	it("pauseHidden: false keeps beating in a hidden tab", async () => {
		tab("hidden");
		const a = heartbeat(node(), { url: "/api/presence", intervalMs: 10_000, pauseHidden: false });
		await vi.advanceTimersByTimeAsync(20_000);
		expect(fetchSpy).toHaveBeenCalledTimes(3);
		a?.destroy?.();
	});

	it("destroy stops the beat and the tab listener", async () => {
		const a = heartbeat(node(), { url: "/api/presence", intervalMs: 10_000 });
		a?.destroy?.();
		await vi.advanceTimersByTimeAsync(60_000);
		tab("hidden");
		tab("visible");
		expect(fetchSpy).toHaveBeenCalledTimes(1);
	});

	it("update swaps the url and the interval", async () => {
		const a = heartbeat(node(), { url: "/one", intervalMs: 10_000 });
		await vi.advanceTimersByTimeAsync(0);
		a?.update?.({ url: "/two", intervalMs: 1_000 });
		expect(fetchSpy).toHaveBeenLastCalledWith("/two", expect.anything());
		await vi.advanceTimersByTimeAsync(3_000);
		expect(fetchSpy).toHaveBeenCalledTimes(5);
		a?.destroy?.();
	});

	it("never overlaps: a slow request holds the next beats back", async () => {
		fetchSpy.mockImplementation(() => new Promise(() => {}));
		const a = heartbeat(node(), { url: "/api/presence", intervalMs: 1_000 });
		await vi.advanceTimersByTimeAsync(5_000);
		expect(fetchSpy).toHaveBeenCalledTimes(1);
		a?.destroy?.();
	});

	it("a failed beat goes to onerror and the next one still goes out", async () => {
		const onerror = vi.fn();
		fetchSpy.mockRejectedValueOnce(new Error("offline"));
		const a = heartbeat(node(), { url: "/api/presence", intervalMs: 1_000, onerror });
		await vi.advanceTimersByTimeAsync(1_000);
		expect(onerror).toHaveBeenCalledOnce();
		expect(fetchSpy).toHaveBeenCalledTimes(2);
		a?.destroy?.();
	});

	it("a non-2xx answer is an error too", async () => {
		const onerror = vi.fn();
		fetchSpy.mockResolvedValueOnce(new Response(null, { status: 503 }));
		const a = heartbeat(node(), { url: "/api/presence", intervalMs: 1_000, onerror });
		await vi.advanceTimersByTimeAsync(0);
		expect(onerror).toHaveBeenCalledOnce();
		a?.destroy?.();
	});
});
