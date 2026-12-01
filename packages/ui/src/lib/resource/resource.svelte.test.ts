import { describe, expect, it } from "vitest";
import { createResource } from "./resource.svelte.js";

const deferred = <T>() => Promise.withResolvers<T>();

describe("createResource", () => {
	it("goes idle → loading → ready with the data", async () => {
		const d = deferred<number>();
		const r = createResource(() => d.promise, { immediate: false });
		expect(r.state).toBe("idle");
		const done = r.reload();
		expect(r.state).toBe("loading");
		d.resolve(7);
		await done;
		expect(r.state).toBe("ready");
		expect(r.data).toBe(7);
	});

	it("an empty array is `empty`, and `isEmpty` decides for other shapes", async () => {
		const list = createResource(async () => [] as number[]);
		await list.reload();
		expect(list.state).toBe("empty");
		const page = createResource(async () => ({ items: [] as number[] }), {
			isEmpty: (p) => p.items.length === 0,
		});
		await page.reload();
		expect(page.state).toBe("empty");
		const off = createResource(async () => [] as number[], { isEmpty: false });
		await off.reload();
		expect(off.state).toBe("ready");
	});

	it("a failed load is `error` with the reason, and reload recovers", async () => {
		let fail = true;
		const r = createResource(async () => {
			if (fail) throw new Error("nope");
			return "ok";
		});
		await r.reload();
		expect(r.state).toBe("error");
		expect((r.error as Error).message).toBe("nope");
		fail = false;
		await r.reload();
		expect(r.state).toBe("ready");
		expect(r.error).toBeUndefined();
	});

	it("the latest reload wins, whatever the order of the answers", async () => {
		const answers = [deferred<string>(), deferred<string>()];
		let i = 0;
		const r = createResource(() => answers[i++].promise, { immediate: false });
		const first = r.reload();
		const second = r.reload();
		answers[1].resolve("new");
		await second;
		answers[0].resolve("old");
		await first;
		expect(r.data).toBe("new");
		expect(r.state).toBe("ready");
	});
});
