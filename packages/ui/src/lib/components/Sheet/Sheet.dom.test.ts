import { afterAll, beforeAll, describe, expect, it, mock } from "bun:test";
import { createRawSnippet, tick } from "svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Sheet from "./Sheet.svelte";

// #2342: only the handle and header started the swipe; the body does too once nothing under the finger can scroll up.
const view = (window as unknown as { happyDOM: { setViewport(v: { width: number }): void } })
	.happyDOM;
beforeAll(() => view.setViewport({ width: 400 }));
afterAll(() => view.setViewport({ width: 1280 }));

const children = createRawSnippet(() => ({
	render: () =>
		'<div><p class="text">Body text</p><button>Row</button><div class="inner"><p>Nested</p></div></div>',
}));

async function open(props: { swipeToDismiss?: boolean } = {}) {
	const onclose = mock();
	render(Sheet, { open: true, title: "Sessions", onclose, children, ...props });
	await tick();
	const find = (selector: string) => document.querySelector<HTMLElement>(selector) as HTMLElement;
	return { onclose, find };
}

/** A finger going down (or `by` < 0, up) from `el`; returns whether the first move was taken from the browser. */
async function swipe(el: HTMLElement, by = 400) {
	const fire = (type: string, y: number) => {
		const e = new Event(type, { bubbles: true, cancelable: true });
		const touches = type === "touchend" ? [] : [{ identifier: 1, clientX: 10, clientY: y }];
		Object.defineProperty(e, "touches", { value: touches });
		el.dispatchEvent(e);
		return e.defaultPrevented;
	};
	fire("touchstart", 100);
	const taken = fire("touchmove", 100 + by / 40);
	fire("touchmove", 100 + by / 2);
	fire("touchmove", 100 + by);
	fire("touchend", 100 + by);
	await tick();
	return taken;
}

describe("Sheet swipe from the body", () => {
	it("dismisses when nothing under the finger is scrolled", async () => {
		const { onclose, find } = await open();
		expect(await swipe(find(".text"))).toBe(true);
		expect(onclose).toHaveBeenCalledTimes(1);
	});

	it("leaves a scrolled body, or a scrolled scroller inside it, to the browser", async () => {
		const { onclose, find } = await open();
		find(".ca-sheet__body").scrollTop = 20;
		expect(await swipe(find(".text"))).toBe(false);
		find(".ca-sheet__body").scrollTop = 0;
		find(".inner").scrollTop = 20;
		expect(await swipe(find(".inner p"))).toBe(false);
		expect(onclose).not.toHaveBeenCalled();
	});

	it("leaves controls, a text selection and an upward move alone", async () => {
		const { onclose, find } = await open();
		expect(await swipe(find("button:not([aria-label])"))).toBe(false);
		expect(await swipe(find(".text"), -200)).toBe(false);
		getSelection()?.selectAllChildren(find(".text"));
		expect(await swipe(find(".text"))).toBe(false);
		getSelection()?.removeAllRanges();
		expect(onclose).not.toHaveBeenCalled();
	});

	it("does nothing with swipeToDismiss={false}", async () => {
		const { onclose, find } = await open({ swipeToDismiss: false });
		expect(await swipe(find(".text"))).toBe(false);
		expect(onclose).not.toHaveBeenCalled();
	});
});
