import { afterAll, beforeEach, describe, expect, it, jest } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const { createSeed, endSession, restoreUser, startSession, setPersistedUser, persisted } =
	await import("../../src/lib/state/index.js");
const { seededHead } = await import("../../src/lib/integrations/head/first-paint.js");

/** #1114: reopening the app shows the cached data of the same person at once, never another person's. */

const tick = () => new Promise<void>((r) => queueMicrotask(r));
const html = document.documentElement;
const DAY = 24 * 60 * 60 * 1000;

/** Runs the head script on a clean `<html>`, as the browser would before the first paint. */
function runHead(options?: { maxAge?: number }) {
	html.removeAttribute("data-ca-seeded");
	const script = /<script>([\s\S]*)<\/script>/.exec(seededHead(options))?.[1] as string;
	new Function(script)();
	return html.hasAttribute("data-ca-seeded");
}

/** A page load: nothing is live from the earlier one, only storage stays. */
const reboot = () => {
	setPersistedUser(null);
	html.removeAttribute("data-ca-seeded");
};

beforeEach(() => {
	localStorage.clear();
	reboot();
});

describe("createSeed", () => {
	it("the second boot of the same person has the cached data before any network", async () => {
		startSession("u1");
		const first = createSeed<string[]>("ca:feed", { throttle: 0 });
		expect(first.value).toBeUndefined();
		expect(first.seeded).toBe(false);
		first.save(["a", "b"]);
		await tick();

		reboot();
		expect(restoreUser()).toBe("u1");
		const second = createSeed<string[]>("ca:feed");
		expect(second.value).toEqual(["a", "b"]);
		expect(second.seeded).toBe(true);
	});

	it("another person never reads it: starting their session drops the cache", async () => {
		startSession("u1");
		const mine = createSeed<string>("ca:feed", { throttle: 0 });
		mine.save("u1 data");
		await tick();

		reboot();
		restoreUser();
		startSession("u2");
		expect(createSeed<string>("ca:feed").value).toBeUndefined();
		expect(localStorage.getItem("ca:feed@u:u1")).toBeNull();
		expect(Object.keys(localStorage).filter((k) => k.includes("u1"))).toEqual([]);
	});

	it("a value older than maxAge is ignored", async () => {
		startSession("u1");
		localStorage.setItem(
			"ca:feed@u:u1",
			JSON.stringify({ v: 1, data: { at: Date.now() - DAY - 1000, data: "old" } })
		);
		expect(createSeed<string>("ca:feed").value).toBeUndefined();
		localStorage.setItem(
			"ca:feed@u:u1",
			JSON.stringify({ v: 1, data: { at: Date.now() - DAY - 1000, data: "old" } })
		);
		expect(createSeed<string>("ca:feed", { maxAge: 2 * DAY }).value).toBe("old");
	});

	it("saves at most once per throttle window, the last value lands", async () => {
		jest.useFakeTimers();
		try {
			startSession("u1");
			const seed = createSeed<number>("ca:count", { throttle: 40 });
			const saved = () => JSON.parse(localStorage.getItem("ca:count@u:u1") as string).data.data;
			for (const n of [1, 2, 3, 4]) seed.save(n);
			await tick();
			expect(saved()).toBe(4);
			seed.save(5);
			seed.save(6);
			await tick();
			expect(saved()).toBe(4);
			jest.advanceTimersByTime(39);
			expect(saved()).toBe(4);
			jest.advanceTimersByTime(1);
			expect(saved()).toBe(6);
		} finally {
			jest.useRealTimers();
		}
	});

	it("without a session nothing is read from or written to the device", async () => {
		localStorage.setItem("ca:feed", JSON.stringify({ v: 1, data: { at: Date.now(), data: "x" } }));
		const seed = createSeed<string>("ca:feed", { throttle: 0 });
		expect(seed.value).toBeUndefined();
		seed.save("y");
		await tick();
		expect(Object.keys(localStorage)).toEqual(["ca:feed"]);
	});

	it("a seed created before the session is known follows it", async () => {
		startSession("u1");
		createSeed<string>("ca:feed", { throttle: 0 }).save("mine");
		await tick();
		reboot();
		const early = createSeed<string>("ca:feed");
		expect(early.value).toBeUndefined();
		restoreUser();
		expect(early.value).toBe("mine");
	});
});

describe("sessions", () => {
	it("restoreUser marks <html data-ca-seeded> for a session inside maxAge", () => {
		startSession("u1");
		reboot();
		expect(restoreUser()).toBe("u1");
		expect(html.hasAttribute("data-ca-seeded")).toBe(true);
	});

	it("restoreUser gives null and no mark for an old session, and keeps the data for the same person", async () => {
		startSession("u1");
		const seed = createSeed<string>("ca:feed", { throttle: 0, maxAge: 10 * DAY });
		seed.save("kept");
		await tick();
		localStorage.setItem("ca:session", JSON.stringify({ u: "u1", at: Date.now() - DAY - 1000 }));
		reboot();
		expect(restoreUser()).toBeNull();
		expect(html.hasAttribute("data-ca-seeded")).toBe(false);
		startSession("u1");
		expect(createSeed<string>("ca:feed", { maxAge: 10 * DAY }).value).toBe("kept");
	});

	it("restoreUser is null on a device that never signed in", () => {
		expect(restoreUser()).toBeNull();
	});

	it("endSession removes the person's cache and drafts, the session, and keeps device preferences", async () => {
		startSession("u1");
		createSeed<string>("ca:feed", { throttle: 0 }).save("x");
		const draft = persisted("ca:draft", { text: "" }, { scope: "user" });
		draft.current.text = "private";
		const pref = persisted("ca:pref", { dense: true });
		pref.current.dense = false;
		await tick();
		endSession();
		await tick();
		expect(Object.keys(localStorage)).toEqual(["ca:pref"]);
		expect(html.hasAttribute("data-ca-seeded")).toBe(false);
		expect(draft.current.text).toBe("");
		expect(restoreUser()).toBeNull();
	});
});

describe("seededHead", () => {
	it("sets data-ca-seeded before the first paint for a remembered session", () => {
		startSession("u1");
		expect(runHead()).toBe(true);
	});

	it("sets nothing without a session, with an old one, or with a broken one", () => {
		expect(runHead()).toBe(false);
		localStorage.setItem("ca:session", JSON.stringify({ u: "u1", at: Date.now() - DAY - 1000 }));
		expect(runHead()).toBe(false);
		expect(runHead({ maxAge: 3 * DAY })).toBe(true);
		localStorage.setItem("ca:session", "{nope");
		expect(runHead()).toBe(false);
	});

	it("hides the splash with CSS until the component takes over", () => {
		expect(seededHead()).toContain("html[data-ca-seeded] .ca-splash{display:none}");
	});
});
