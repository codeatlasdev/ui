import { afterAll, beforeEach, describe, expect, it, jest } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const { persisted, clearScope, setPersistedUser } =
	await import("../../src/lib/state/persisted.svelte.js");

/** #1190: one primitive for state that survives a reload: versioned, migrated, scoped to a user, cleared on logout. */

const tick = () => new Promise<void>((r) => queueMicrotask(r));
const stored = (key: string) => JSON.parse(localStorage.getItem(key) as string);
let made: { destroy(): void }[] = [];
const make = <T extends { destroy(): void }>(p: T) => {
	made.push(p);
	return p;
};

beforeEach(() => {
	for (const p of made) p.destroy();
	made = [];
	localStorage.clear();
	sessionStorage.clear();
	setPersistedUser(null);
});

describe("persisted: reading", () => {
	it("is the default when nothing is stored, and hydrated", () => {
		const p = make(persisted("ca:t:a", { density: "comfortable", cols: [] as string[] }));
		expect(p.current).toEqual({ density: "comfortable", cols: [] });
		expect(p.hydrated).toBe(true);
	});

	it("reads what an earlier visit stored", () => {
		localStorage.setItem("ca:t:a", JSON.stringify({ v: 1, data: { density: "compact" } }));
		const p = make(persisted("ca:t:a", { density: "comfortable" }));
		expect(p.current.density).toBe("compact");
	});

	it("1000 reads of current make no getItem call after hydrating", () => {
		const real = Object.getOwnPropertyDescriptor(globalThis, "localStorage") as PropertyDescriptor;
		let reads = 0;
		const wrapped = new Proxy(localStorage, {
			get(t, k) {
				if (k === "getItem") {
					return (key: string) => {
						reads++;
						return t.getItem(key);
					};
				}
				const v = Reflect.get(t, k);
				return typeof v === "function" ? v.bind(t) : v;
			},
		});
		Object.defineProperty(globalThis, "localStorage", { configurable: true, value: wrapped });
		try {
			const p = make(persisted("ca:t:a", { n: 1 }));
			const afterHydrate = reads;
			for (let i = 0; i < 1000; i++) expect(p.current.n).toBe(1);
			expect(reads).toBe(afterHydrate);
			expect(afterHydrate).toBeGreaterThan(0);
		} finally {
			Object.defineProperty(globalThis, "localStorage", real);
		}
	});

	it("corrupted JSON, a throwing migrate and a failed validate give the default", () => {
		localStorage.setItem("ca:t:a", "{not json");
		expect(make(persisted("ca:t:a", { n: 1 })).current).toEqual({ n: 1 });
		localStorage.setItem("ca:t:b", JSON.stringify({ v: 1, data: { n: 5 } }));
		const boom = persisted(
			"ca:t:b",
			{ n: 1 },
			{
				version: 2,
				migrate: () => {
					throw new Error("bad");
				},
			}
		);
		expect(make(boom).current).toEqual({ n: 1 });
		localStorage.setItem("ca:t:c", JSON.stringify({ v: 1, data: { n: "x" } }));
		const strict = persisted(
			"ca:t:c",
			{ n: 1 },
			{ validate: (v: unknown) => typeof (v as { n: unknown }).n === "number" }
		);
		expect(make(strict).current).toEqual({ n: 1 });
	});

	it("validate accepts a Standard Schema and uses the value it returns", () => {
		localStorage.setItem("ca:t:a", JSON.stringify({ v: 1, data: { n: "7" } }));
		const schema = {
			"~standard": {
				validate: (v: unknown) => ({ value: { n: Number((v as { n: string }).n) } }),
			},
		};
		expect(make(persisted("ca:t:a", { n: 1 }, { validate: schema })).current).toEqual({ n: 7 });
		const reject = { "~standard": { validate: () => ({ issues: [{ message: "no" }] }) } };
		expect(make(persisted("ca:t:a", { n: 1 }, { validate: reject })).current).toEqual({ n: 1 });
	});
});

describe("persisted: versions", () => {
	it("migrates a version 1 value when read as version 2, and stores it as version 2", () => {
		localStorage.setItem("ca:t:a", JSON.stringify({ v: 1, data: { density: "compact" } }));
		const p = make(
			persisted(
				"ca:t:a",
				{ density: "comfortable", cols: [] as string[] },
				{
					version: 2,
					migrate: (old: unknown, from: number) => ({
						...(old as { density: string }),
						cols: from === 1 ? ["id"] : [],
					}),
				}
			)
		);
		expect(p.current).toEqual({ density: "compact", cols: ["id"] });
		expect(stored("ca:t:a")).toEqual({ v: 2, data: { density: "compact", cols: ["id"] } });
	});

	it("a value stored without an envelope is version 0", () => {
		localStorage.setItem("ca:t:a", JSON.stringify({ density: "compact" }));
		const seen: number[] = [];
		const p = make(
			persisted(
				"ca:t:a",
				{ density: "comfortable" },
				{
					migrate: (old: unknown, from: number) => (seen.push(from), old as { density: string }),
				}
			)
		);
		expect(p.current.density).toBe("compact");
		expect(seen).toEqual([0]);
	});

	it("an older value without migrate, or a newer one, gives the default and leaves storage alone", () => {
		localStorage.setItem("ca:t:a", JSON.stringify({ v: 1, data: { n: 5 } }));
		expect(make(persisted("ca:t:a", { n: 1 }, { version: 2 })).current).toEqual({ n: 1 });
		localStorage.setItem("ca:t:b", JSON.stringify({ v: 9, data: { n: 5 } }));
		expect(make(persisted("ca:t:b", { n: 1 })).current).toEqual({ n: 1 });
		expect(stored("ca:t:b")).toEqual({ v: 9, data: { n: 5 } });
	});
});

describe("persisted: writing", () => {
	it("assigning current stores { v, data }", async () => {
		const p = make(persisted("ca:t:a", { n: 1 }));
		p.current = { n: 2 };
		await tick();
		expect(stored("ca:t:a")).toEqual({ v: 1, data: { n: 2 } });
	});

	it("a nested change is stored too, once per tick", async () => {
		const p = make(persisted("ca:t:a", { density: "comfortable", cols: [] as string[] }));
		p.current.density = "compact";
		p.current.cols.push("a");
		p.current.cols.push("b");
		await tick();
		expect(stored("ca:t:a").data).toEqual({ density: "compact", cols: ["a", "b"] });
	});

	it("a primitive value works", async () => {
		const p = make(persisted("ca:t:a", "none"));
		p.current = "thread-2";
		await tick();
		expect(stored("ca:t:a")).toEqual({ v: 1, data: "thread-2" });
		expect(make(persisted("ca:t:a", "none")).current).toBe("thread-2");
	});

	it("reset goes back to the default and forgets the stored value", async () => {
		const p = make(persisted("ca:t:a", { n: 1 }));
		p.current.n = 4;
		await tick();
		p.reset();
		await tick();
		expect(p.current).toEqual({ n: 1 });
		expect(localStorage.getItem("ca:t:a")).toBeNull();
	});

	it("two instances of one key in a page stay equal", async () => {
		const a = make(persisted("ca:t:a", { n: 1 }));
		const b = make(persisted("ca:t:a", { n: 1 }));
		a.current.n = 3;
		await tick();
		expect(b.current.n).toBe(3);
	});

	it("session storage keeps its own key and no sync", async () => {
		const p = make(persisted("ca:t:s", { n: 1 }, { storage: "session", sync: "broadcast" }));
		p.current.n = 2;
		await tick();
		expect(JSON.parse(sessionStorage.getItem("ca:t:s") as string).data).toEqual({ n: 2 });
		expect(localStorage.getItem("ca:t:s")).toBeNull();
	});

	it("blocked storage: the value lives in memory and nothing throws", async () => {
		const real = Object.getOwnPropertyDescriptor(globalThis, "localStorage") as PropertyDescriptor;
		Object.defineProperty(globalThis, "localStorage", {
			configurable: true,
			get() {
				throw new DOMException("denied", "SecurityError");
			},
		});
		try {
			const p = make(persisted("ca:t:a", { n: 1 }));
			p.current.n = 2;
			await tick();
			expect(p.current.n).toBe(2);
		} finally {
			Object.defineProperty(globalThis, "localStorage", real);
		}
	});
});

describe("persisted: user scope and clearScope", () => {
	it("a user-scoped value lives under the key plus the user", async () => {
		setPersistedUser("u1");
		const p = make(persisted("ca:draft", { text: "" }, { scope: "user" }));
		p.current.text = "hi";
		await tick();
		expect(stored("ca:draft@u:u1").data).toEqual({ text: "hi" });
		expect(localStorage.getItem("ca:draft")).toBeNull();
	});

	it("without a user nothing is read or written", async () => {
		localStorage.setItem("ca:draft", JSON.stringify({ v: 1, data: { text: "other" } }));
		const p = make(persisted("ca:draft", { text: "" }, { scope: "user" }));
		p.current.text = "hi";
		await tick();
		expect(p.hydrated).toBe(false);
		expect(Object.keys(localStorage)).toEqual(["ca:draft"]);
	});

	it("switching the user shows that user's value, never the previous one's", async () => {
		setPersistedUser("u1");
		const p = make(persisted("ca:draft", { text: "" }, { scope: "user" }));
		p.current.text = "one";
		await tick();
		setPersistedUser("u2");
		expect(p.current.text).toBe("");
		p.current.text = "two";
		await tick();
		setPersistedUser("u1");
		expect(p.current.text).toBe("one");
	});

	it("clearScope('user', 'u1') removes only u1's keys and empties live state", async () => {
		setPersistedUser("u1");
		const mine = make(persisted("ca:draft", { text: "" }, { scope: "user" }));
		mine.current.text = "one";
		await tick();
		localStorage.setItem("ca:draft@u:u2", JSON.stringify({ v: 1, data: { text: "two" } }));
		const device = make(persisted("ca:ui", { n: 1 }));
		device.current.n = 5;
		await tick();
		clearScope("user", "u1");
		await tick();
		expect(Object.keys(localStorage).sort()).toEqual(["ca:draft@u:u2", "ca:ui"]);
		expect(mine.current.text).toBe("");
		expect(device.current.n).toBe(5);
	});

	it("clearScope('user') without an id removes every user's keys, session storage included", () => {
		localStorage.setItem("a@u:u1", "{}");
		localStorage.setItem("b@u:u2", "{}");
		localStorage.setItem("c", "{}");
		sessionStorage.setItem("d@u:u1", "{}");
		clearScope("user");
		expect(Object.keys(localStorage)).toEqual(["c"]);
		expect(sessionStorage.length).toBe(0);
	});

	it("a pending write does not bring a cleared key back", async () => {
		setPersistedUser("u1");
		const p = make(persisted("ca:draft", { text: "" }, { scope: "user" }));
		p.current.text = "one";
		clearScope("user", "u1");
		await tick();
		await tick();
		expect(localStorage.getItem("ca:draft@u:u1")).toBeNull();
	});
});

describe("persisted: other tabs", () => {
	const fromOtherTab = (key: string, value: unknown) => {
		const raw = JSON.stringify({ v: 1, data: value });
		localStorage.setItem(key, raw);
		window.dispatchEvent(
			new StorageEvent("storage", { key, newValue: raw, storageArea: localStorage })
		);
	};

	it("a storage event from another tab changes current at once, and is not written back", () => {
		const p = make(persisted("ca:t:a", { n: 1 }));
		fromOtherTab("ca:t:a", { n: 9 });
		// read right after the synchronous dispatch: "at once" with no wall clock (#1771)
		expect(p.current.n).toBe(9);
	});

	it("a key removed in another tab goes back to the default", () => {
		localStorage.setItem("ca:t:a", JSON.stringify({ v: 1, data: { n: 5 } }));
		const p = make(persisted("ca:t:a", { n: 1 }));
		localStorage.removeItem("ca:t:a");
		window.dispatchEvent(
			new StorageEvent("storage", { key: "ca:t:a", newValue: null, storageArea: localStorage })
		);
		expect(p.current.n).toBe(1);
	});

	it("another key's event, and sync: false, change nothing", () => {
		const p = make(persisted("ca:t:a", { n: 1 }));
		const off = make(persisted("ca:t:b", { n: 1 }, { sync: false }));
		fromOtherTab("ca:t:other", { n: 9 });
		fromOtherTab("ca:t:b", { n: 9 });
		expect(p.current.n).toBe(1);
		expect(off.current.n).toBe(1);
	});

	// #1771: no wall clock. A second receiver on the channel, created after the store's, gets the same message after
	// it (channels receive in creation order), so by then the value has changed: a debounce or deferred apply fails.
	it("broadcast: a message from another tab changes current as it arrives", async () => {
		const p = make(persisted("ca:ptr", "a", { sync: "broadcast" }));
		const other = new BroadcastChannel("ca:persisted");
		const probe = new BroadcastChannel("ca:persisted");
		const arrived = new Promise<unknown>((r) => {
			probe.onmessage = () => r(p.current);
		});
		other.postMessage({ k: "ca:ptr", raw: JSON.stringify({ v: 1, data: "b" }) });
		expect(await arrived).toBe("b");
		other.close();
		probe.close();
	});

	it("broadcast: a write is announced to the other tabs", async () => {
		const other = new BroadcastChannel("ca:persisted");
		const announced = Promise.withResolvers<unknown>();
		other.onmessage = (e) => announced.resolve(e.data);
		const p = make(persisted("ca:ptr", "a", { sync: "broadcast" }));
		p.current = "b";
		expect(await announced.promise).toEqual({
			k: "ca:ptr",
			raw: JSON.stringify({ v: 1, data: "b" }),
		});
		other.close();
	});

	it("a user-scoped value hears only its own user's key", () => {
		setPersistedUser("u1");
		const p = make(persisted("ca:draft", { text: "" }, { scope: "user" }));
		fromOtherTab("ca:draft@u:u2", { text: "theirs" });
		expect(p.current.text).toBe("");
		fromOtherTab("ca:draft@u:u1", { text: "mine" });
		expect(p.current.text).toBe("mine");
	});
});

describe("persisted: throttle and defer", () => {
	it("throttle writes the first change at once and the last one after the wait", async () => {
		jest.useFakeTimers();
		try {
			const p = make(persisted("ca:t:a", { n: 0 }, { throttle: 40 }));
			p.current.n = 1;
			await tick();
			expect(stored("ca:t:a").data.n).toBe(1);
			p.current.n = 2;
			p.current.n = 3;
			await tick();
			expect(stored("ca:t:a").data.n).toBe(1);
			jest.advanceTimersByTime(39);
			expect(stored("ca:t:a").data.n).toBe(1);
			jest.advanceTimersByTime(1);
			expect(stored("ca:t:a").data.n).toBe(3);
		} finally {
			jest.useRealTimers();
		}
	});

	it("flush writes a waiting change now", async () => {
		const p = make(persisted("ca:t:a", { n: 0 }, { throttle: 1000 }));
		p.current.n = 1;
		await tick();
		p.current.n = 2;
		p.flush();
		expect(stored("ca:t:a").data.n).toBe(2);
	});

	it("defer keeps the first read for the next microtask", async () => {
		localStorage.setItem("ca:t:a", JSON.stringify({ v: 1, data: { n: 5 } }));
		const p = make(persisted("ca:t:a", { n: 1 }, { defer: true }));
		expect(p.current.n).toBe(1);
		expect(p.hydrated).toBe(false);
		await tick();
		expect(p.current.n).toBe(5);
		expect(p.hydrated).toBe(true);
	});
});
