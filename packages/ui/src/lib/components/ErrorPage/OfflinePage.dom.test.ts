import { afterEach, describe, expect, it, mock } from "bun:test";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import OfflinePage from "./OfflinePage.svelte";

const real = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = real;
	Reflect.deleteProperty(navigator, "onLine");
	sessionStorage.clear();
});

const serve = (answer: () => Promise<Response>) => {
	globalThis.fetch = mock(answer) as unknown as typeof fetch;
};

describe("OfflinePage (#2618)", () => {
	it("says the server is down when the network is up", async () => {
		serve(async () => new Response("", { status: 502 }));
		const onback = mock();
		const { container } = render(OfflinePage, { onback });
		await until(() => container.textContent?.includes("We cannot reach the server"));
		expect(onback).not.toHaveBeenCalled();
	});

	it("says offline when there is no network, without asking the server", async () => {
		Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
		serve(async () => new Response(""));
		const { container } = render(OfflinePage, { onback: mock() });
		await until(() => container.textContent?.includes("You are offline"));
		expect(globalThis.fetch).not.toHaveBeenCalled();
	});

	it("goes back by itself when the origin answers", async () => {
		serve(async () => new Response(""));
		const onback = mock();
		render(OfflinePage, { onback });
		await until(() => onback.mock.calls.length > 0);
		expect(onback).toHaveBeenCalledTimes(1);
	});
});
