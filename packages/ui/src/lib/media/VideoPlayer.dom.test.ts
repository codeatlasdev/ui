import { afterEach, describe, expect, it } from "bun:test";
import { q } from "../../../tests/_helpers/dom";
import { click, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import VideoPlayer from "./VideoPlayer.svelte";

// The swipe that leaves immersive (#1930): the frame carries a transform only while it is dragged. A transform at rest
// makes the frame the containing block of its fixed descendants (the bar, the captions) and moves them with it.
const realMatchMedia = window.matchMedia;
afterEach(() => {
	window.matchMedia = realMatchMedia;
});

/** A phone: coarse pointer, narrow viewport (VideoPlayer's `phone()`). */
function asPhone() {
	window.matchMedia = ((query: string) => ({
		matches: true,
		media: query,
		onchange: null,
		addEventListener() {},
		removeEventListener() {},
		addListener() {},
		removeListener() {},
		dispatchEvent: () => false,
	})) as typeof window.matchMedia;
}

const pointer = (el: Element, type: string, y: number) =>
	el.dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			pointerId: 1,
			pointerType: "touch",
			button: 0,
			clientY: y,
		})
	);

describe("VideoPlayer immersive swipe", () => {
	it("translates the frame only while it is dragged down", async () => {
		asPhone();
		HTMLMediaElement.prototype.play = () => Promise.resolve();
		const screen = render(VideoPlayer, { src: "/v.mp4", aspect: "9/16", duration: 30 });
		const root = q(screen.container, ".ca-video");
		await click(q(screen.container, ".ca-video__play"));
		await until(() => root.hasAttribute("data-immersive") || undefined);

		const frame = q(screen.container, ".ca-video__frame");
		expect(frame.hasAttribute("data-dragging")).toBe(false);

		pointer(frame, "pointerdown", 100);
		pointer(frame, "pointermove", 140);
		await until(() => frame.hasAttribute("data-dragging") || undefined);
		expect(frame.style.getPropertyValue("--_video-drag")).toBe("40px");

		// Released: the transform goes with the drag (whether the swipe went far enough to leave is layout, not this).
		pointer(frame, "pointerup", 140);
		await until(() => !frame.hasAttribute("data-dragging") || undefined);
		expect(frame.hasAttribute("data-dragging")).toBe(false);
	});
});
