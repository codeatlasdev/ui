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

/** A running animation that ends when `finish()` is called. */
function running(endTime = 250) {
	let finish = () => {};
	const finished = new Promise<void>((r) => (finish = r));
	const animation = {
		playState: "running",
		effect: { getComputedTiming: () => ({ endTime }) },
		finished,
	};
	return { finish, animation: animation as unknown as Animation };
}
const layer = () => document.querySelector(".ca-popover-content, .ca-floating");

describe("what an exit waits for (#2650)", () => {
	it("its own animation, not one the content was already running", async () => {
		const content = running(8000);
		const exit = running();
		HTMLElement.prototype.getAnimations = function () {
			return this.dataset.state === "closed"
				? [content.animation, exit.animation]
				: [content.animation];
		};
		const screen = render(Popover, { open: true } as never);
		await until(layer);
		await screen.rerender({ open: false });
		await frame();
		await frame();
		expect(layer()).not.toBeNull();
		exit.finish();
		await until(() => layer() === null || null);
	});
});
