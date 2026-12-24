import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { click, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";

type Navigation = {
	cancel: () => void;
	to: { url: URL } | null;
	type: string;
	delta?: number;
	willUnload: boolean;
};
let navigate: (n: Navigation) => void = () => {};
const goto = mock(async (_url: URL) => {});
void mock.module("$app/navigation", () => ({
	beforeNavigate: (fn: typeof navigate) => (navigate = fn),
	goto,
}));
const { default: UnsavedGuard } = await import("./unsaved-guard.svelte");
const { default: Exit } = await import("./UnsavedExit.test.svelte");

function go(extra: Partial<Navigation> = {}) {
	const cancel = mock();
	navigate({
		cancel,
		to: { url: new URL("http://localhost/list") },
		type: "link",
		willUnload: false,
		...extra,
	});
	flushSync();
	return cancel;
}

const button = (name: string) =>
	until(() => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === name));

describe("UnsavedGuard (#2718)", () => {
	it("lets everything through without edits", () => {
		render(UnsavedGuard, { when: false });
		expect(go()).not.toHaveBeenCalled();
	});

	it("holds a navigation, stays on Keep editing and goes on Discard", async () => {
		goto.mockClear();
		render(UnsavedGuard, { when: true });
		expect(go()).toHaveBeenCalled();
		await click(await button("Keep editing"));
		expect(goto).not.toHaveBeenCalled();
		go();
		await click(await button("Discard"));
		expect(String(goto.mock.calls[0]?.[0])).toBe("http://localhost/list");
	});

	it("replays Back as the same history step", async () => {
		const back = mock();
		history.go = back;
		render(UnsavedGuard, { when: true });
		go({ type: "popstate", delta: -1 });
		await click(await button("Discard"));
		expect(back).toHaveBeenCalledWith(-1);
	});

	it("leaves a link to another site to the browser, which asks by itself", () => {
		render(UnsavedGuard, { when: true });
		const to = { url: new URL("https://example.com/") };
		// Kit's `cancel` on such a link only drops the click: nothing would happen, and nobody would know why.
		expect(go({ to, willUnload: true })).not.toHaveBeenCalled();
		const leaving = new Event("beforeunload", { cancelable: true });
		dispatchEvent(leaving);
		expect(leaving.defaultPrevented).toBe(true);
		expect(go({ to: null, type: "leave", willUnload: true })).toHaveBeenCalled();
	});

	it("asks without a history entry, which the replayed step would land on", async () => {
		render(UnsavedGuard, { when: true });
		const layers: boolean[] = [];
		const heard = (e: Event) =>
			layers.push(...(e as CustomEvent).detail.layers.map((l: { history: boolean }) => l.history));
		document.addEventListener("layerchange", heard);
		go();
		await click(await button("Keep editing"));
		document.removeEventListener("layerchange", heard);
		expect(layers[0]).toBe(false);
	});

	it("lets the page's own path through", () => {
		render(UnsavedGuard, { when: true, stayOnPath: "/list" });
		expect(go()).not.toHaveBeenCalled();
	});

	it("guards an exit inside the page with the same dialog (#2491)", async () => {
		const onclose = mock();
		const view = render(Exit, { onclose });
		await click(view.getByRole("button", { name: "Close panel" }));
		expect(onclose).not.toHaveBeenCalled();
		await click(await button("Discard"));
		expect(onclose).toHaveBeenCalledTimes(1);
	});
});
