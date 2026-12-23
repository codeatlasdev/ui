import { describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { mountStream } from "./event-stream-fixture.svelte.ts";

/** A server that answers each connection with one `updated` event and stays open. */
function server() {
	const calls: { url: string; credentials?: RequestCredentials; signal: AbortSignal }[] = [];
	const fetch = async (input: string | URL | Request, init?: RequestInit) => {
		calls.push({ url: String(input), credentials: init?.credentials, signal: init!.signal! });
		return new Response(
			new ReadableStream({
				start: (c) => c.enqueue(new TextEncoder().encode("event: updated\ndata: 1\n\n")),
			})
		);
	};
	return { calls, fetch };
}
const tick = async () => {
	for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
	flushSync();
};

describe("useEventStream (#2451)", () => {
	it("dispatches by name, reports state, reopens on url or enabled, closes on destroy", async () => {
		const { calls, fetch } = server();
		const got: string[] = [];
		const { input, live, stop } = mountStream(fetch as typeof globalThis.fetch, got);
		flushSync();
		await tick();
		expect(got).toEqual(["1"]);
		expect(live.state).toBe("live");
		expect(calls[0]!.credentials).toBe("include");

		input.url = "https://x.test/b";
		await tick();
		expect(calls[0]!.signal.aborted).toBe(true);
		expect(calls[1]!.url).toBe("https://x.test/b");

		input.enabled = false;
		await tick();
		expect(calls[1]!.signal.aborted).toBe(true);
		expect(live.state).toBe("closed");
		expect(live.connected).toBe(false);

		input.enabled = true;
		await tick();
		stop();
		expect(calls[2]!.signal.aborted).toBe(true);
		expect(calls).toHaveLength(3);
	});
});
