import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { toast } from "../../stores/toast.svelte.ts";
import Toaster from "./Toaster.svelte";

type Run = { el: Element; frames: Keyframe[]; finish: () => void };
const real = Element.prototype.animate;
const root = document.documentElement;
let runs: Run[] = [];
let ids: string[] = [];
beforeEach(() => {
	runs = [];
	for (const name of ["--ca-paint-fast", "--ca-duration-fast", "--ca-duration-base"])
		root.style.setProperty(name, "120ms");
	Element.prototype.animate = function (this: Element, frames: Keyframe[]) {
		const run = { el: this, frames, finish: () => {} };
		const animation = {
			cancel() {},
			currentTime: 0,
			playState: "running",
			onfinish: null as null | (() => void),
		};
		run.finish = () => animation.onfinish?.();
		runs.push(run);
		return animation as unknown as Animation;
	} as never;
});
afterEach(() => {
	for (const id of ids) toast.remove(id);
	ids = [];
	root.removeAttribute("style");
	Element.prototype.animate = real;
});

const shown = () => [...document.querySelectorAll(".ca-toast__message")].map((m) => m.textContent);
const show = (...texts: string[]) => (ids = texts.map((t) => toast.show(t)));
const exits = () => runs.filter((r) => r.el.textContent?.includes("two"));

describe("a toast that leaves (#2652)", () => {
	it("stays, out of reach, until its exit ends", async () => {
		render(Toaster);
		show("one", "two", "three");
		await until(() => shown().length === 3 || null);
		toast.remove(ids[1]);
		await until(() => exits().length || null);
		expect(shown()).toEqual(["one", "two", "three"]);
		expect(exits()[0].el.closest("[inert]")).not.toBeNull();
		// Svelte starts the exit once a first, empty animation has ended.
		await until(() => {
			for (const run of exits()) run.finish();
			return shown().length === 2 || null;
		});
		expect(shown()).toEqual(["one", "three"]);
	});

	it("so does one pushed out by a newer toast", async () => {
		render(Toaster, { max: 1 });
		show("two");
		await until(() => shown().length === 1 || null);
		ids.push(toast.show("next"));
		await until(() => exits().length || null);
		expect(shown()).toContain("two");
	});

	it("and one with a position of its own, the only one there", async () => {
		render(Toaster);
		ids = [toast.show("two", { position: "top-center" })];
		await until(() => shown().length === 1 || null);
		toast.remove(ids[0]);
		await until(() => exits().length || null);
		expect(shown()).toEqual(["two"]);
	});
});
