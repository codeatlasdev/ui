import { afterAll, beforeAll, describe, expect, it, mock } from "bun:test";
import { createRawSnippet, tick } from "svelte";
import { holdExit } from "../../../../tests/_helpers/dom-layer/exit.ts";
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
	let at = 0;
	const fire = (type: string, y: number) => {
		const e = new Event(type, { bubbles: true, cancelable: true });
		const touches = type === "touchend" ? [] : [{ identifier: 1, clientX: 10, clientY: y }];
		Object.defineProperty(e, "touches", { value: touches });
		// 200 ms a step: a slow finger, so only the distance counts.
		Object.defineProperty(e, "timeStamp", { value: (at += 200) });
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

// #2866: Chrome read the end of the drag as a fling and ate the next tap on the page.
it("a drag on the handle takes the touch from the browser, a tap there does not", async () => {
	const { find } = await open();
	const grab = find(".ca-sheet__grab");
	Object.assign(grab, { setPointerCapture() {} });
	Object.defineProperty(grab, "offsetParent", { value: document.body });
	const move = () => {
		const e = new Event("touchmove", { bubbles: true, cancelable: true });
		grab.dispatchEvent(e);
		return e.defaultPrevented;
	};
	expect(move()).toBe(false);
	grab.dispatchEvent(
		new PointerEvent("pointerdown", { isPrimary: true, pointerType: "touch", bubbles: true })
	);
	expect(move()).toBe(true);
	grab.dispatchEvent(new PointerEvent("pointerup", { isPrimary: true, pointerType: "touch" }));
});

describe("Sheet swipe from the body", () => {
	const frames = async () => {
		for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
	};

	it("leaves from where the finger let go, and opens again at rest", async () => {
		const exit = holdExit();
		const page = render(Sheet, { open: true, title: "Sessions", children });
		await tick();
		const sheet = () => document.querySelector("dialog") as HTMLElement;
		await swipe(sheet().querySelector(".text") as HTMLElement);
		expect(sheet().dataset.state).toBe("closed");
		await frames();
		expect(sheet().style.translate).toBe("0 400px");
		await page.rerender({ open: false });
		await page.rerender({ open: true });
		await tick();
		expect(sheet().style.translate).toBe("");
		exit.restore();
	});

	it("springs back after a drag too short to close", async () => {
		const { find } = await open();
		const sheet = find("dialog");
		sheet.getBoundingClientRect = () => ({ height: 1000 }) as DOMRect;
		await swipe(find(".text"), 60);
		await frames();
		expect(sheet.dataset.state).toBe("open");
		const by = Number.parseFloat(sheet.style.translate.split(" ")[1] ?? "0");
		expect(by).toBeGreaterThan(0);
		expect(by).toBeLessThan(60);
	});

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
