import { describe, expect, it } from "bun:test";
import { createRawSnippet, flushSync } from "svelte";
import {
	checkA11y,
	press,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import StoryViewer from "./StoryViewer.svelte";

type StoryItem = { duration?: number; author?: string };

const items: StoryItem[] = [{ duration: 7000, author: "Ana" }, { author: "Bia" }];
const content = createRawSnippet<[StoryItem, number]>((_, i) => ({
	render: () => `<div><p>Update ${i()}</p></div>`,
}));
const actions = createRawSnippet(() => ({
	render: () => `<div><input aria-label="Reply" /><button type="button">Send</button></div>`,
}));

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const title = () => $("h2").textContent;

function pointer(el: Element, type: string, y = 0) {
	el.dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			isPrimary: true,
			pointerId: 1,
			button: 0,
			clientX: 1,
			clientY: y,
		})
	);
	flushSync();
}

async function open() {
	render(StoryViewer, { open: true, items, content, actions });
	await until(() => document.querySelector(".ca-story__stage"));
}

describe("StoryViewer without media (#2333)", () => {
	it("draws the content, with no image, and advances after its duration", async () => {
		await open();
		expect($(".ca-story__stage p").textContent).toBe("Update 0");
		expect(document.querySelector("img, video")).toBeNull();
		expect($<HTMLElement>(".ca-story__frame").style.getPropertyValue("--ca-story-ms")).toBe(
			"7000ms"
		);
		expect(await checkA11y($("dialog"))).toHaveNoViolations();
		$('[data-state="active"] .ca-story__fill').dispatchEvent(
			new Event("animationend", { bubbles: true })
		);
		flushSync();
		expect(title()).toBe("Bia");
		expect($(".ca-story__stage p").textContent).toBe("Update 1");
	});

	it("leaves the story alone while the actions are pressed or typed in", async () => {
		await open();
		const input = $<HTMLInputElement>("input");
		const paused = () => $("dialog").hasAttribute("data-paused");
		pointer(input, "pointerdown");
		expect(paused()).toBe(false);
		pointer(input, "pointerup");
		for (const key of ["ArrowRight", "ArrowLeft", " "]) await press(input, key);
		expect(title()).toBe("Ana");
		expect(paused()).toBe(false);
		expect(input.closest(".ca-story__stage")).toBeNull();
	});

	it("does not close when a drag scrolls content taller than the screen", async () => {
		await open();
		const box = $(".ca-story__content");
		Object.defineProperties(box, { scrollHeight: { value: 900 }, clientHeight: { value: 400 } });
		const text = $(".ca-story__content p");
		pointer(text, "pointerdown");
		pointer(text, "pointerup", 300);
		expect(document.querySelector('dialog[data-state="open"]')).not.toBeNull();
	});
});
