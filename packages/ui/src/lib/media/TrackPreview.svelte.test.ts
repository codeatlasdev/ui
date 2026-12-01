import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { setLocale } from "../i18n/index.js";
import Harness from "./TrackPreview.test.svelte";

/** A live 1280x720 canvas track: generated, no picker and no network. */
function canvasTrack(): MediaStreamTrack {
	const canvas = document.createElement("canvas");
	canvas.width = 1280;
	canvas.height = 720;
	const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
	ctx.fillStyle = "#246";
	ctx.fillRect(0, 0, 1280, 720);
	return canvas.captureStream(5).getVideoTracks()[0] as MediaStreamTrack;
}

const tracks: MediaStreamTrack[] = [];
const track = () => {
	const t = canvasTrack();
	tracks.push(t);
	return t;
};
afterEach(() => {
	for (const t of tracks.splice(0)) t.stop();
	setLocale("en");
});

const slider = (c: Element) => q<HTMLElement>(c, '[role="slider"]');
const region = (c: Element) => q(c, '[data-testid="region"]').textContent;
const key = (el: Element, k: string, shiftKey = false) =>
	el.dispatchEvent(
		new KeyboardEvent("keydown", { key: k, shiftKey, bubbles: true, cancelable: true })
	);
const ready = (c: Element) => vi.waitFor(() => expect(region(c)).not.toBe("none"));
const SIZE = { width: 640, height: 360 };

describe("TrackPreview (#1218)", () => {
	it("plays the track in a muted video", async () => {
		const t = track();
		const screen = await render(Harness, { props: { track: t, size: SIZE } });
		const video = q<HTMLVideoElement>(screen.container, "video");
		expect((video.srcObject as MediaStream).getVideoTracks()[0]).toBe(t);
		expect(video.muted).toBe(true);
		expect(video.hasAttribute("controls")).toBe(false);
	});

	it("centers the rectangle and says its area in pixels", async () => {
		const screen = await render(Harness, { props: { track: track(), size: SIZE } });
		await ready(screen.container);
		expect(region(screen.container)).toBe("320,180,640,360");
		expect(slider(screen.container).getAttribute("aria-valuetext")).toBe(
			"Area 640 x 360 px at x 320, y 180"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("speaks pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, { props: { track: track(), size: SIZE } });
		await ready(screen.container);
		expect(slider(screen.container).getAttribute("aria-valuetext")).toBe(
			"Área 640 x 360 px em x 320, y 180"
		);
	});

	it("arrows move it 1% of the picture and keep it inside", async () => {
		const screen = await render(Harness, { props: { track: track(), size: SIZE } });
		await ready(screen.container);
		const s = slider(screen.container);
		key(s, "ArrowRight");
		await vi.waitFor(() => expect(region(screen.container)).toBe("333,180,640,360"));
		key(s, "ArrowDown");
		await vi.waitFor(() => expect(region(screen.container)).toBe("333,187,640,360"));
		expect(s.getAttribute("aria-valuetext")).toBe("Area 640 x 360 px at x 333, y 187");
		key(s, "ArrowRight", true);
		await vi.waitFor(() => expect(region(screen.container)).toBe("461,187,640,360"));
		for (let i = 0; i < 60; i++) key(s, "ArrowRight");
		await vi.waitFor(() => expect(region(screen.container)).toBe("640,187,640,360"));
		for (let i = 0; i < 200; i++) key(s, "ArrowUp");
		await vi.waitFor(() => expect(region(screen.container)).toBe("640,0,640,360"));
	});

	it("dragging moves it by the pointer distance in picture pixels", async () => {
		const screen = await render(Harness, { props: { track: track(), size: SIZE } });
		await ready(screen.container);
		const s = slider(screen.container);
		const box = q(screen.container, ".ca-trackpreview__stage").getBoundingClientRect();
		const scale = 1280 / box.width;
		const r = s.getBoundingClientRect();
		const fire = (el: Element | Window, type: string, x: number, y: number) =>
			el.dispatchEvent(
				new PointerEvent(type, {
					clientX: x,
					clientY: y,
					pointerId: 1,
					isPrimary: true,
					button: 0,
					bubbles: true,
				})
			);
		fire(s, "pointerdown", r.left + 5, r.top + 5);
		fire(window, "pointermove", r.left + 5 + 100 / scale, r.top + 5);
		fire(window, "pointerup", r.left + 5 + 100 / scale, r.top + 5);
		await vi.waitFor(() => expect(region(screen.container)).toBe("420,180,640,360"));
		fire(s, "pointerdown", r.left, r.top);
		fire(window, "pointermove", r.left - 9999, r.top - 9999);
		fire(window, "pointerup", r.left - 9999, r.top - 9999);
		await vi.waitFor(() => expect(region(screen.container)).toBe("0,0,640,360"));
	});

	it("shrinks the rectangle to a small picture", async () => {
		const screen = await render(Harness, {
			props: { track: track(), size: { width: 4000, height: 3000 } },
		});
		await ready(screen.container);
		expect(region(screen.container)).toBe("0,0,1280,720");
	});

	it("without a track it waits and shows no rectangle", async () => {
		const screen = await render(Harness, { props: { track: null } });
		expect(screen.container.querySelector('[role="slider"]')).toBeNull();
		expect(screen.container.querySelector(".ca-trackpreview__wait")).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
