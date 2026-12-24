import { afterEach, describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { frame } from "../../../../tests/_helpers/dom-layer/exit.ts";
import { checkA11y, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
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
