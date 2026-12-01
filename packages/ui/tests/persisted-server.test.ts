import { describe, expect, it } from "bun:test";

/** #1190: on the server (no `window`) importing and reading gives the default and touches no storage. */
describe("persisted on the server", () => {
	it("reads the default without a window, and a write never leaks to the next read", async () => {
		expect(typeof window).toBe("undefined");
		const { persisted, clearScope, setPersistedUser } = await import(
			"../src/lib/state/persisted.svelte.js"
		);
		const p = persisted("ca:t:a", { density: "comfortable", cols: [] as string[] });
		expect(p.current).toEqual({ density: "comfortable", cols: [] });
		expect(p.hydrated).toBe(false);
		p.current.cols.push("leak");
		p.current = { density: "compact", cols: ["leak"] };
		expect(p.current).toEqual({ density: "comfortable", cols: [] });
		expect(() => {
			setPersistedUser("u1");
			clearScope("user", "u1");
			p.reset();
			p.flush();
		}).not.toThrow();
	});
});
