import { afterEach, describe, expect, it } from "bun:test";
import { frame } from "../../../tests/_helpers/dom-layer/exit.ts";
import { stubPopoverApi } from "../../../tests/_helpers/dom-layer/popover.ts";
import { render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Popover from "../components/Popover/Popover.svelte";

stubPopoverApi();
const real = HTMLElement.prototype.getAnimations;
afterEach(() => {
	HTMLElement.prototype.getAnimations = real;
});

/** A running animation of keyframes `animationName` on the page's body, that ends when `finish()` is called. */
function running(animationName: string, endTime: number) {
	let finish = () => {};
	const finished = new Promise<void>((r) => (finish = r));
	const keyframes: Keyframe[][] = [];
	const effect = {
		target: document.body,
		getComputedTiming: () => ({ endTime }),
		getKeyframes: () => [{ opacity: "0" }, { opacity: "1" }],
		setKeyframes: (k: Keyframe[]) => keyframes.push(k),
	};
	return {
		finish,
		keyframes,
		animation: { playState: "running", animationName, effect, finished },
	};
}
const layer = () => document.querySelector(".ca-popover-content, .ca-floating");

/** Closes a popover whose content plays `content()`: it is there until its own exit ends, and not after. */
async function closes(content: () => object) {
	const exit = running("out", 250);
	HTMLElement.prototype.getAnimations = function (this: HTMLElement) {
		return this.dataset.state === "closed" ? [content(), exit.animation] : [content()];
	} as never;
	const screen = render(Popover, { open: true } as never);
	await until(layer);
	await screen.rerender({ open: false });
	await frame();
	await frame();
	expect(layer()).not.toBeNull();
	exit.finish();
	await until(() => layer() === null || null);
}

describe("what an exit waits for (#2650)", () => {
	it("its own animation, not one the content was already running", async () => {
		const { animation } = running("spin", 8000);
		await closes(() => animation);
	});

	// Leaving the modal state rebuilds the boxes of a dialog: the browser starts the content's animations again.
	it("nor one of the content that the close started over", async () => {
		await closes(() => running("spin", 8000).animation);
	});
});

describe("a layer turned around halfway (#2651)", () => {
	it("goes on from how it looks, not from its first keyframe", async () => {
		const [enter, exit] = [running("in", 250), running("out", 250)];
		HTMLElement.prototype.getAnimations = function (this: HTMLElement) {
			return [this.dataset.state === "closed" ? exit.animation : enter.animation];
		} as never;
		const screen = render(Popover, { open: true } as never);
		await until(layer);
		document.body.style.opacity = "0.6";
		await screen.rerender({ open: false });
		await frame();
		expect(exit.keyframes.at(-1)).toMatchObject([{ opacity: "0.6" }, { opacity: "1" }]);
		document.body.style.opacity = "0.4";
		await screen.rerender({ open: true });
		await frame();
		expect(enter.keyframes.at(-1)).toMatchObject([{ opacity: "0.4" }, { opacity: "1" }]);
		document.body.style.opacity = "";
	});
});
