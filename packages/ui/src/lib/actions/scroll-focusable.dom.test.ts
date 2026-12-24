import { afterEach, beforeEach, expect, it, spyOn } from "bun:test";
import { type HeldResize, holdResize } from "../../../tests/_helpers/dom-layer/resize.ts";
import { scrollFocusable } from "./scroll-focusable.ts";

let resize: HeldResize;
beforeEach(() => void (resize = holdResize()));
afterEach(() => resize.restore());

// #2870: read in the mutation callback, the size laid the page out once more for every row a virtual list swapped.
it("measures after layout, not on each row that enters", async () => {
	const box = document.body.appendChild(document.createElement("div"));
	let height = 100;
	const read = spyOn(box, "scrollHeight", "get" as never).mockImplementation(
		(() => height) as never
	);
	const stop = scrollFocusable()(box);
	read.mockClear();
	height = 900;
	for (let i = 0; i < 3; i++) {
		box.append(document.createElement("p"));
		await new Promise((resolve) => setTimeout(resolve, 0));
	}
	expect(read).not.toHaveBeenCalled();
	resize.deliver(900);
	expect(box.tabIndex).toBe(0);
	stop?.();
});
