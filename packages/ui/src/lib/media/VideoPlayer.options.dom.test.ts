import { afterEach, describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import {
	checkA11y,
	click,
	press,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./VideoExtras.test.svelte";
import VideoPlayer from "./VideoPlayer.svelte";
import { VideoShortcuts } from "./extras/index.ts";

const Real = globalThis.IntersectionObserver;
afterEach(() => {
	globalThis.IntersectionObserver = Real;
});
const playBtn = (c: HTMLElement) => c.querySelector<HTMLButtonElement>(".ca-video__play");
// What is hidden is CSS (`video-player.css`), keyed by this.
const hidden = (c: HTMLElement) => c.querySelector(".ca-video")!.getAttribute("data-controls");
const playing = (c: HTMLElement) => {
	c.querySelector("video")!.dispatchEvent(new Event("play"));
	flushSync();
};

describe("VideoPlayer controls (#2430)", () => {
	it('"none": the play button stays for the keyboard', async () => {
		const { container, getByRole } = render(VideoPlayer, { src: "/a.mp4", controls: "none" });
		expect(hidden(container)).toBe("none");
		expect(getByRole("button", { name: "Play", exact: true })).toBe(playBtn(container)!);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it('"on-play": the bar arrives with the first play', () => {
		const { container } = render(VideoPlayer, { src: "/a.mp4", controls: "on-play" });
		expect(hidden(container)).toBe("on-play");
		playing(container);
		expect(container.querySelector(".ca-video")!.hasAttribute("data-seen")).toBe(true);
	});

	it("a cover stays until the first play, and keeps focus in the player", async () => {
		const { container, getByRole } = render(Harness, { title: "Setup guide" });
		const cover = getByRole("button", { name: "Play video: Setup guide" });
		expect(await checkA11y(container)).toHaveNoViolations();
		container.querySelector("video")!.play = async () => void playing(container);
		cover.focus();
		await click(cover);
		await until(() => !container.querySelector(".ca-video__cover") || null);
		expect(document.activeElement).toBe(playBtn(container));
	});
});

describe("VideoPlayer keys and off screen (#2447)", () => {
	it("? lists the keys, Escape closes the list", async () => {
		const { container, getByRole, queryByRole } = render(Harness, {});
		await press(playBtn(container)!, "?");
		expect(getByRole("group", { name: "Keyboard shortcuts" }).textContent).toContain("Full screen");
		expect(await checkA11y(container)).toHaveNoViolations();
		await press(document.activeElement as HTMLElement, "Escape");
		expect(queryByRole("group", { name: "Keyboard shortcuts" })).toBeNull();
		expect(document.activeElement).toBe(playBtn(container));
	});

	it("pauses when it leaves the viewport, only when asked", () => {
		let leave: (() => void) | undefined;
		globalThis.IntersectionObserver = class {
			constructor(cb: IntersectionObserverCallback) {
				leave = () => cb([{ isIntersecting: false } as IntersectionObserverEntry], this as never);
			}
			observe() {}
			disconnect() {}
		} as never;
		const { container } = render(Harness, { away: true });
		let paused = 0;
		container.querySelector("video")!.pause = () => void paused++;
		playing(container);
		leave!();
		expect(paused).toBe(1);
		leave = undefined;
		render(VideoPlayer, { src: "/a.mp4" });
		expect(leave).toBeUndefined();
	});

	it("starting one player pauses the other", () => {
		const a = render(VideoPlayer, { src: "/a.mp4" }).container;
		const b = render(VideoPlayer, { src: "/b.mp4" }).container;
		let paused = 0;
		a.querySelector("video")!.pause = () => void paused++;
		playing(a);
		playing(b);
		expect(paused).toBe(1);
	});
});
