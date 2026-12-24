import { afterAll, afterEach, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const { createOutbox } = await import("../../src/lib/offline/outbox.svelte.js");

/**
 * #1117: an action taken offline is kept, sent in order when the network returns, and a failed one stays with a
 * way to try again.
 */

let online = true;
const goOnline = () => {
	online = true;
	window.dispatchEvent(new Event("online"));
};
const settle = () => new Promise((r) => setTimeout(r, 0));

function deferred<T = void>() {
	let resolve!: (v: T) => void;
	let reject!: (e: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

let boxes: { destroy(): void }[] = [];
const track = <T extends { destroy(): void }>(box: T) => {
	boxes.push(box);
	return box;
};

beforeEach(() => {
	online = true;
	localStorage.clear();
});
afterEach(() => {
	for (const box of boxes) box.destroy();
	boxes = [];
});

describe("createOutbox (#1117)", () => {
	it("sends an action at once while online and drops it once the server has it", async () => {
		const sent: string[] = [];
		const delivered: unknown[] = [];
		const box = track(
			createOutbox<string>({
				online: () => online,
				send: async (p) => (sent.push(p), `saved:${p}`),
				onSent: (item, result) => delivered.push([item.payload, result]),
			})
		);
		box.add("a");
		await settle();
		expect(sent).toEqual(["a"]);
		expect(box.items).toEqual([]);
		expect(box.pending).toBe(0);
		expect(delivered).toEqual([["a", "saved:a"]]);
	});

	it("an action queued offline is sent when the network returns, in the order it was added", async () => {
		online = false;
		const sent: string[] = [];
		const box = track(
			createOutbox<string>({ online: () => online, send: async (p) => void sent.push(p) })
		);
		box.add("a");
		box.add("b");
		box.add("c");
		await settle();
		expect(sent).toEqual([]);
		expect(box.pending).toBe(3);
		goOnline();
		await settle();
		expect(sent).toEqual(["a", "b", "c"]);
		expect(box.pending).toBe(0);
	});

	it("never starts one action before the one ahead of it has finished", async () => {
		const gates = [deferred(), deferred()];
		const started: string[] = [];
		const box = track(
			createOutbox<string>({
				online: () => online,
				send: (p) => {
					started.push(p);
					return gates[started.length - 1].promise;
				},
			})
		);
		box.add("a");
		box.add("b");
		await settle();
		expect(started).toEqual(["a"]);
		gates[0].resolve();
		await settle();
		expect(started).toEqual(["a", "b"]);
		gates[1].resolve();
		await settle();
		expect(box.pending).toBe(0);
	});

	it("reports syncing while the queue empties, and not before or after", async () => {
		online = false;
		const gate = deferred();
		const box = track(createOutbox<string>({ online: () => online, send: () => gate.promise }));
		box.add("a");
		expect(box.syncing).toBe(false);
		goOnline();
		await settle();
		expect(box.syncing).toBe(true);
		gate.resolve();
		await settle();
		expect(box.syncing).toBe(false);
	});

	it("a failure keeps the action as failed and stops the queue behind it", async () => {
		const sent: string[] = [];
		const failed: string[] = [];
		const box = track(
			createOutbox<string>({
				online: () => online,
				send: async (p) => {
					sent.push(p);
					if (p === "b") throw new TypeError("Failed to fetch");
				},
				onFailed: (item) => failed.push(`${item.payload}:${item.status}`),
			})
		);
		box.add("a");
		box.add("b");
		box.add("c");
		await settle();
		expect(sent).toEqual(["a", "b"]);
		expect(box.items.map((i) => [i.payload, i.status])).toEqual([
			["b", "failed"],
			["c", "queued"],
		]);
		expect(failed).toEqual(["b:failed"]);
		expect(box.syncing).toBe(false);
	});

	it("retry sends the failed action again and then the ones behind it", async () => {
		let broken = true;
		const sent: string[] = [];
		const box = track(
			createOutbox<string>({
				online: () => online,
				send: async (p) => {
					sent.push(p);
					if (broken && p === "a") throw new Error("down");
				},
			})
		);
		box.add("a");
		box.add("b");
		await settle();
		expect(sent).toEqual(["a"]);
		broken = false;
		await box.retry(box.items[0].id);
		expect(sent).toEqual(["a", "a", "b"]);
		expect(box.pending).toBe(0);
	});

	it("counts the attempts of an action", async () => {
		const box = track(
			createOutbox<string>({
				online: () => online,
				send: async () => {
					throw new Error("down");
				},
			})
		);
		const item = box.add("a");
		await settle();
		await box.retry(item.id);
		expect(box.items[0].attempts).toBe(2);
	});

	it("discard drops a failed action and the queue moves on", async () => {
		const sent: string[] = [];
		const box = track(
			createOutbox<string>({
				online: () => online,
				send: async (p) => {
					sent.push(p);
					if (p === "a") throw new Error("rejected");
				},
			})
		);
		box.add("a");
		box.add("b");
		await settle();
		box.discard(box.items[0].id);
		await settle();
		expect(sent).toEqual(["a", "b"]);
		expect(box.pending).toBe(0);
	});

	it("keeps the queue across a reload, and a send cut off mid-flight goes again", async () => {
		online = false;
		const first = createOutbox<string>({
			online: () => online,
			storageKey: "q",
			send: async () => {},
		});
		first.add("a");
		first.add("b");
		first.destroy();
		const saved = JSON.parse(localStorage.getItem("q") ?? "[]");
		saved[0].status = "sending";
		localStorage.setItem("q", JSON.stringify(saved));

		// Offline again after the reload: the cut-off send shows as waiting, not as on the wire.
		const offlineBox = createOutbox<string>({
			online: () => online,
			storageKey: "q",
			send: async () => {},
		});
		expect(offlineBox.items.map((i) => i.status)).toEqual(["queued", "queued"]);
		offlineBox.destroy();

		online = true;
		const sent: string[] = [];
		const second = track(
			createOutbox<string>({
				online: () => online,
				storageKey: "q",
				send: async (p) => void sent.push(p),
			})
		);
		await settle();
		expect(sent).toEqual(["a", "b"]);
		expect(second.pending).toBe(0);
		expect(JSON.parse(localStorage.getItem("q") ?? "null")).toEqual([]);
	});

	it("stops listening for the network when destroyed", async () => {
		online = false;
		const sent: string[] = [];
		const box = createOutbox<string>({
			online: () => online,
			send: async (p) => void sent.push(p),
		});
		box.add("a");
		box.destroy();
		goOnline();
		await settle();
		expect(sent).toEqual([]);
	});
});

const { endSession, startSession } = await import("../../src/lib/state/seed.svelte.js");
const { userKey } = await import("../../src/lib/state/storage.js");

describe("createOutbox and the next person", () => {
	const make = (sent: string[], extra: { scope?: string } = {}) =>
		track(
			createOutbox<string>({
				storageKey: "out",
				online: () => online,
				send: async (p) => void sent.push(p),
				...extra,
			})
		);

	it("drops what Ana queued when Bia signs in, with no code change", async () => {
		const sent: string[] = [];
		online = false;
		startSession("ana");
		make(sent).add("ana's order");
		for (const box of boxes) box.destroy();
		endSession();
		startSession("bia");
		online = true;
		make(sent);
		await settle();
		expect(sent).toEqual([]);
		expect(localStorage.getItem("out")).toBe("[]");
	});

	it("drops them when Ana's session expired and Bia signs in", async () => {
		const sent: string[] = [];
		online = false;
		startSession("ana");
		const box = make(sent);
		box.add("ana's order");
		startSession("bia");
		goOnline();
		await settle();
		expect([sent, box.items]).toEqual([[], []]);
	});

	it("endSession empties a live queue, even without startSession", async () => {
		const sent: string[] = [];
		online = false;
		const box = make(sent);
		box.add("x");
		endSession();
		goOnline();
		await settle();
		expect([sent, box.items]).toEqual([[], []]);
	});

	it("keeps each scope under its own user key", async () => {
		online = false;
		make([], { scope: "ana" }).add("a");
		expect(localStorage.getItem(userKey("out", "ana"))).toContain('"a"');
		expect(make([], { scope: "bia" }).items).toEqual([]);
	});

	it("clear() forgets the queue", async () => {
		online = false;
		const box = make([]);
		box.add("a");
		box.clear();
		expect([box.items, localStorage.getItem("out")]).toEqual([[], null]);
	});

	it("a send ending after destroy() does not write a dropped queue back", async () => {
		const gate = deferred();
		const box = track(
			createOutbox<string>({ storageKey: "out", online: () => true, send: () => gate.promise })
		);
		box.add("a");
		box.add("b");
		box.destroy();
		localStorage.removeItem("out");
		gate.resolve();
		await settle();
		expect(localStorage.getItem("out")).toBe("[]");
	});

	it("sends nothing after destroy()", async () => {
		const sent: string[] = [];
		const gate = deferred();
		const box = track(
			createOutbox<string>({
				online: () => true,
				send: (p) => {
					sent.push(p);
					return gate.promise;
				},
			})
		);
		box.add("a");
		box.add("b");
		box.destroy();
		gate.resolve();
		await settle();
		expect(sent).toEqual(["a"]);
	});
});

describe("createOutbox in a tab another tab signed out", () => {
	const KEY = "queue";
	const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "[]") as { payload: string }[];
	/** What `startSession` / `endSession` of another tab leave behind: no listener of this one runs. */
	const elsewhere = (user?: string) =>
		user
			? localStorage.setItem("ca:session", JSON.stringify({ u: user, at: Date.now() }))
			: localStorage.removeItem("ca:session");
	const stale = (sent: string[]) =>
		track(
			createOutbox<string>({
				storageKey: KEY,
				online: () => online,
				send: async (p) => void sent.push(p),
			})
		);

	it("does not leave an action without an owner for the next person to send", async () => {
		startSession("ana");
		const sent: string[] = [];
		const box = stale(sent);
		elsewhere();
		box.add("ana's");
		await settle();
		elsewhere("bia");
		stale(sent);
		await settle();
		expect(sent).toEqual([]);
	});

	it.each(["an add", "the network returning"])(
		"keeps the next person's queue on %s",
		async (how) => {
			startSession("ana");
			online = false;
			const sent: string[] = [];
			const box = stale(sent);
			if (how !== "an add") box.add("ana's");
			await settle();
			elsewhere("bia");
			localStorage.setItem(
				KEY,
				JSON.stringify([{ id: "1", payload: "bia's", status: "queued", attempts: 0, owner: "bia" }])
			);
			if (how === "an add") box.add("late");
			else goOnline();
			await settle();
			expect(stored().map((i) => i.payload)).toContain("bia's");
			if (how !== "an add") expect(sent).toEqual([]);
		}
	);
});
