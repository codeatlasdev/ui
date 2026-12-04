import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TOAST_MAX, toast } from "./toast.svelte.js";

afterEach(() => {
	vi.useRealTimers();
	toast.setMax(TOAST_MAX);
	for (const t of [...toast.items]) toast.remove(t.id);
});

const avatar = createRawSnippet(() => ({ render: () => "<span>MA</span>" }));

describe("toast rich options (#671)", () => {
	it("keeps icon, avatar, position, onclick, actions and dismissible on the item", () => {
		const onclick = vi.fn();
		const actions = [{ label: "Reply", onClick: () => {} }];
		toast.show("New DM", { avatar, position: "top-left", onclick, actions, dismissible: false });
		expect(toast.items[0]).toMatchObject({
			position: "top-left",
			onclick,
			actions,
			dismissible: false,
		});
		expect(toast.items[0]?.avatar).toBe(avatar);
	});

	it("an actions list sets the 8 s default duration like a single action", () => {
		toast.show("x", { actions: [{ label: "Go", onClick: () => {} }] });
		expect(toast.items[0]?.duration).toBe(8000);
	});

	it("toasts that carry a handler or an avatar never merge as repeats", () => {
		toast.show("Ping", { onclick: () => {} });
		toast.show("Ping", { onclick: () => {} });
		toast.show("Ping", { avatar });
		toast.show("Ping", { avatar });
		expect(toast.items).toHaveLength(3);
	});

	it("sticky never auto-dismisses and ignores duration", () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		toast.show("Reconnecting…", { sticky: true, duration: 100 });
		vi.advanceTimersByTime(60_000);
		expect(toast.items).toHaveLength(1);
		expect(toast.items[0]).toMatchObject({ duration: 0, sticky: true });
	});

	it("setMax caps the stack and drops the oldest first", () => {
		toast.setMax(2);
		toast.show("a", { duration: 0 });
		toast.show("b", { duration: 0 });
		toast.show("c", { duration: 0 });
		expect(toast.items.map((t) => t.message)).toEqual(["b", "c"]);
	});

	it("lowering the max trims what is already on screen", () => {
		for (const m of ["a", "b", "c"]) toast.show(m, { duration: 0 });
		toast.setMax(1);
		expect(toast.items.map((t) => t.message)).toEqual(["c"]);
	});

	it("a sticky toast outlives older plain ones when the stack is full", () => {
		toast.setMax(2);
		toast.show("call", { sticky: true });
		toast.show("b", { duration: 0 });
		toast.show("c", { duration: 0 });
		expect(toast.items.map((t) => t.message)).toEqual(["call", "c"]);
	});

	describe("toast.promise", () => {
		it("shows a persistent loading toast, then replaces it in place with the success", async () => {
			let resolve!: (v: number) => void;
			const p = new Promise<number>((r) => (resolve = r));
			toast.promise(p, { loading: "Saving…", success: (n) => `Saved ${n}`, error: "Failed" });
			expect(toast.items).toHaveLength(1);
			const loading = toast.items[0];
			expect(loading).toMatchObject({ message: "Saving…", duration: 0, loading: true });
			resolve(3);
			await p;
			await Promise.resolve();
			expect(toast.items).toHaveLength(1);
			expect(toast.items[0]).toMatchObject({
				id: loading?.id,
				message: "Saved 3",
				variant: "success",
				duration: 4000,
			});
			expect(toast.items[0]?.loading).toBeFalsy();
		});

		it("a rejection becomes an error toast and still rejects the returned promise", async () => {
			const p = Promise.reject(new Error("boom"));
			const out = toast.promise(p, {
				loading: "Sending",
				success: "Sent",
				error: (e) => `Failed: ${(e as Error).message}`,
			});
			await expect(out).rejects.toThrow("boom");
			await Promise.resolve();
			expect(toast.items[0]).toMatchObject({ message: "Failed: boom", variant: "error" });
		});

		it("returns the value of the promise", async () => {
			const out = toast.promise(Promise.resolve("ok"), {
				loading: "…",
				success: "done",
				error: "no",
			});
			await expect(out).resolves.toBe("ok");
		});
	});
});
