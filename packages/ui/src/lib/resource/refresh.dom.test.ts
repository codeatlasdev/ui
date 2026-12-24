import { afterEach, beforeEach, describe, expect, it, jest, mock, spyOn } from "bun:test";
import { flushSync } from "svelte";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./Refresh.test.svelte";
import { every } from "./refresh.svelte.ts";
import type { Resource } from "./resource.svelte.ts";

const settle = async () => {
	for (let i = 0; i < 5; i++) await Promise.resolve();
	flushSync();
};
const advance = async (ms: number) => {
	jest.advanceTimersByTime(ms);
	await settle();
};

let hidden = false;
const visibility = (value: boolean) => {
	hidden = value;
	document.dispatchEvent(new Event("visibilitychange"));
};
beforeEach(() => {
	hidden = false;
	jest.useFakeTimers();
	spyOn(document, "hidden", "get").mockImplementation(() => hidden);
});
afterEach(() => {
	jest.useRealTimers();
	mock.restore();
});

async function refreshing(load: () => Promise<string>, only?: (data: string) => boolean) {
	const view = render(Harness, { load, options: { refresh: every(1000, { while: only }) } });
	await settle();
	return { ...view, resource: view.exports.resource as Resource<string> };
}

describe("createResource refresh (#2475)", () => {
	it("refreshes without loading, pauses hidden, resumes and stops with the owner", async () => {
		let n = 0;
		const load = mock(async () => `v${++n}`);
		const v = await refreshing(load);
		await advance(1000);
		expect(v.resource.data).toBe("v2");
		expect(v.resource.updatedAt).toBeInstanceOf(Date);
		visibility(true);
		await advance(5000);
		expect(load).toHaveBeenCalledTimes(2);
		visibility(false);
		await settle();
		expect(load).toHaveBeenCalledTimes(3);
		v.unmount();
		await advance(5000);
		expect(load).toHaveBeenCalledTimes(3);
	});

	it("never overlaps, and stops when `while` says so", async () => {
		let answer: (v: string) => void = () => {};
		const load = mock(() => new Promise<string>((r) => (answer = r)));
		const v = await refreshing(load, (s) => s === "pending");
		await advance(5000);
		expect(load).toHaveBeenCalledTimes(1);
		answer("paid");
		await settle();
		await advance(5000);
		expect(load).toHaveBeenCalledTimes(1);
		expect(v.resource.state).toBe("ready");
	});

	it("keeps data when a tick fails, marks it stale and backs off", async () => {
		let fail = false;
		const load = mock(async () => {
			if (fail) throw new Error("500");
			return "good";
		});
		const v = await refreshing(load);
		fail = true;
		await advance(1000);
		expect([v.resource.state, v.resource.data, v.resource.stale]).toEqual(["ready", "good", true]);
		expect(v.container.textContent).toContain("good");
		expect(v.container.textContent).toContain("Not updated since");
		await advance(1000);
		expect(load).toHaveBeenCalledTimes(2);
		await advance(1000);
		expect(load).toHaveBeenCalledTimes(3);
		fail = false;
		jest.useRealTimers();
		expect(await checkA11y(v.container)).toHaveNoViolations();
		await v.resource.reload();
		expect(v.resource.stale).toBe(false);
	});

	it("a failed reload() keeps what is on screen", async () => {
		let fail = false;
		const v = await refreshing(async () => {
			if (fail) throw new Error("500");
			return "item 1";
		});
		fail = true;
		await v.resource.reload();
		flushSync();
		expect(v.resource.data).toBe("item 1");
		expect(v.container.textContent).toContain("item 1");
		expect(v.resource.error).toBeInstanceOf(Error);
	});
});
