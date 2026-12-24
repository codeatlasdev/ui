import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { createRawSnippet, flushSync } from "svelte";
import { frame } from "../../../../tests/_helpers/dom-layer/exit.ts";
import { checkA11y, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { viewport } from "../../stores/viewport.svelte.ts";
import MobilePane from "./MobilePane.svelte";

const real = HTMLElement.prototype.getAnimations;
afterEach(() => {
	HTMLElement.prototype.getAnimations = real;
});

const children = createRawSnippet(() => ({ render: () => "<p>Body</p>" }));
const pane = () => document.querySelector("dialog.ca-mobile-pane");

describe("MobilePane exit", () => {
	it("stays while it slides out, then leaves and returns focus", async () => {
		let finish = () => {};
		const finished = new Promise<void>((r) => (finish = r));
		const out = {
			playState: "running",
			animationName: "out",
			finished,
			effect: {
				target: document.body,
				getComputedTiming: () => ({ endTime: 240 }),
				getKeyframes: () => [{}, {}],
				setKeyframes: () => {},
			},
		};
		HTMLElement.prototype.getAnimations = function (this: HTMLElement) {
			return this.dataset.state === "closed" ? [out] : [];
		} as never;
		const opener = document.body.appendChild(document.createElement("button"));
		opener.textContent = "Open";
		opener.focus();
		const screen = render(MobilePane, { open: true, title: "Maria", children } as never);
		await until(pane);
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await screen.rerender({ open: false });
		await frame();
		await frame();
		expect(pane()?.getAttribute("data-state")).toBe("closed");
		finish();
		await until(() => pane() === null || null);
		await until(() => document.activeElement === opener || null);
		opener.remove();
	});
});

// The viewport store starts in the effect that opens the layer: a state it read there closed the pane on every resize.
it("is not opened again when the screen changes size: a keyboard, a browser bar", async () => {
	const visual = Object.assign(new EventTarget(), { height: 800, offsetTop: 0, scale: 1 });
	Object.defineProperty(window, "visualViewport", { value: visual, configurable: true });
	viewport.init()();
	const show = spyOn(HTMLDialogElement.prototype, "showModal");
	const { unmount } = render(MobilePane, { open: true, title: "Maria", children } as never);
	const first = await until(pane);
	visual.height = 500;
	visual.dispatchEvent(new Event("resize"));
	flushSync();
	expect(document.documentElement.style.getPropertyValue("--ca-app-h")).toBe("500px");
	expect(pane()).toBe(first);
	expect(show).toHaveBeenCalledTimes(1);
	unmount();
	show.mockRestore();
	viewport.init()();
	Reflect.deleteProperty(window, "visualViewport");
});
