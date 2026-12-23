import { describe, expect, it, mock } from "bun:test";

const calls: unknown[] = [];
void mock.module("$app/navigation", () => ({
	goto: async (...args: unknown[]) => calls.push(["goto", ...args]),
}));

describe("closeThenGoto", () => {
	it("unwinds the overlay entries first and keeps the options", async () => {
		const { closeThenGoto, onOverlayUnwind } =
			await import("../../src/lib/kit/overlay-navigation.ts");
		const off = onOverlayUnwind(async () => {
			await Promise.resolve();
			calls.push(["unwound"]);
		});
		const options = { replaceState: true };
		await closeThenGoto("?id=7", options);
		off();
		await closeThenGoto("/a");
		expect(calls).toEqual([["unwound"], ["goto", "?id=7", options], ["goto", "/a"]]);
	});
});
