import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { reduceMotion, resetMedia, touchScreen } from "../../../tests/media";
import VideoPlayer from "./VideoPlayer.svelte";

/** A silent 16-bit mono PCM WAV as a blob URL: a <video> element plays audio-only files, so time is real and no network is used. */
function wavUrl(seconds = 30, rate = 8000): string {
	const samples = Math.round(seconds * rate);
	const buf = new ArrayBuffer(44 + samples * 2);
	const v = new DataView(buf);
	const str = (o: number, s: string) => {
		for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
	};
	str(0, "RIFF");
	v.setUint32(4, 36 + samples * 2, true);
	str(8, "WAVE");
	str(12, "fmt ");
	v.setUint32(16, 16, true);
	v.setUint16(20, 1, true);
	v.setUint16(22, 1, true);
	v.setUint32(24, rate, true);
	v.setUint32(28, rate * 2, true);
	v.setUint16(32, 2, true);
	v.setUint16(34, 16, true);
	str(36, "data");
	v.setUint32(40, samples * 2, true);
	return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}
const vtt = (cues: [string, string, string][]) =>
	URL.createObjectURL(
		new Blob([`WEBVTT\n\n${cues.map(([a, b, t]) => `${a} --> ${b}\n${t}`).join("\n\n")}\n`], {
			type: "text/vtt",
		})
	);

const urls: string[] = [];
const blob = (u: string) => {
	urls.push(u);
	return u;
};
afterEach(async () => {
	for (const u of urls.splice(0)) URL.revokeObjectURL(u);
	vi.restoreAllMocks();
	await resetMedia();
});

const video = (c: Element) => q<HTMLVideoElement>(c, "video");
const playBtn = (c: Element) => q<HTMLButtonElement>(c, ".ca-video__play");
const slider = (c: Element) => q<HTMLElement>(c, '[role="slider"]');
const root = (c: Element) => q<HTMLElement>(c, ".ca-video");
const key = (el: Element, k: string) =>
	el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
const loaded = (c: Element) =>
	vi.waitFor(() => expect(video(c).readyState).toBeGreaterThanOrEqual(1), { timeout: 4000 });
/** Starts playback through the real button and waits for real metadata. */
async function start(c: Element) {
	playBtn(c).click();
	await loaded(c);
}
const props = (extra: Record<string, unknown> = {}) => ({
	props: { src: blob(wavUrl()), title: "Setup", ...extra },
});

describe("VideoPlayer (#721)", () => {
	it("is a named group with play, a slider and no native controls", async () => {
		const screen = await render(VideoPlayer, props());
		await expect.element(screen.getByRole("group", { name: "Setup" })).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Play" }).first()).toBeVisible();
		expect(slider(screen.container).getAttribute("aria-label")).toBe("Seek");
		expect(video(screen.container).hasAttribute("controls")).toBe(false);
		expect(video(screen.container).getAttribute("playsinline")).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("reserves the ratio before anything loads, vertical and horizontal", async () => {
		const wide = await render(VideoPlayer, props({ aspect: "16/9" }));
		const w = root(wide.container).getBoundingClientRect();
		expect(Math.abs(w.width / w.height - 16 / 9)).toBeLessThan(0.02);
		const tall = await render(VideoPlayer, props({ aspect: "9/16" }));
		const t = root(tall.container).getBoundingClientRect();
		expect(Math.abs(t.width / t.height - 9 / 16)).toBeLessThan(0.02);
	});

	it("loads nothing until the first interaction", async () => {
		const screen = await render(VideoPlayer, props());
		expect(video(screen.container).preload).toBe("none");
		playBtn(screen.container).click();
		await vi.waitFor(() => expect(video(screen.container).preload).not.toBe("none"));
	});

	it("play and pause toggle the button label and fire the callbacks", async () => {
		const onplay = vi.fn();
		const onpause = vi.fn();
		const screen = await render(VideoPlayer, props({ onplay, onpause }));
		await start(screen.container);
		await vi.waitFor(() =>
			expect(playBtn(screen.container).getAttribute("aria-label")).toBe("Pause")
		);
		expect(onplay).toHaveBeenCalledTimes(1);
		playBtn(screen.container).click();
		await vi.waitFor(() =>
			expect(playBtn(screen.container).getAttribute("aria-label")).toBe("Play")
		);
		expect(onpause).toHaveBeenCalled();
	});

	it("keyboard: space plays, arrows seek 5 s, m mutes, f asks for fullscreen", async () => {
		const screen = await render(VideoPlayer, props());
		const r = root(screen.container);
		const fs = vi.spyOn(HTMLElement.prototype, "requestFullscreen").mockResolvedValue();
		key(r, " ");
		await loaded(screen.container);
		await vi.waitFor(() => expect(video(screen.container).paused).toBe(false));
		key(r, " ");
		await vi.waitFor(() => expect(video(screen.container).paused).toBe(true));
		const t0 = video(screen.container).currentTime;
		key(r, "ArrowRight");
		await vi.waitFor(() => expect(video(screen.container).currentTime).toBeCloseTo(t0 + 5, 0));
		key(r, "ArrowLeft");
		await vi.waitFor(() => expect(video(screen.container).currentTime).toBeCloseTo(t0, 0));
		key(r, "m");
		await vi.waitFor(() => expect(video(screen.container).muted).toBe(true));
		key(r, "m");
		await vi.waitFor(() => expect(video(screen.container).muted).toBe(false));
		key(r, "f");
		expect(fs).toHaveBeenCalledTimes(1);
	});

	it("speed button cycles 1, 1.25 and 1.5", async () => {
		const screen = await render(VideoPlayer, props());
		const btn = () => q<HTMLButtonElement>(screen.container, ".ca-video__rate");
		expect(btn().textContent?.trim()).toBe("1x");
		btn().click();
		await vi.waitFor(() => expect(video(screen.container).playbackRate).toBe(1.25));
		btn().click();
		await vi.waitFor(() => expect(video(screen.container).playbackRate).toBe(1.5));
		btn().click();
		await vi.waitFor(() => expect(video(screen.container).playbackRate).toBe(1));
	});

	it("shows chapter markers and names the chapter in the slider value", async () => {
		const chapters = [
			{ start: 0, title: "Intro" },
			{ start: 10, title: "Settings" },
			{ start: 20, title: "Wrap up" },
		];
		const screen = await render(VideoPlayer, props({ chapters, duration: 30 }));
		expect(screen.container.querySelectorAll(".ca-video__chapter").length).toBe(2);
		expect(slider(screen.container).getAttribute("aria-valuetext")).toContain("Intro");
		await start(screen.container);
		key(slider(screen.container), "PageUp");
		await vi.waitFor(() =>
			expect(slider(screen.container).getAttribute("aria-valuetext")).toContain("Settings")
		);
		expect(q(screen.container, ".ca-video__chapter-title").textContent).toContain("Settings");
	});

	it("draws .vtt captions itself and keeps them above the controls", async () => {
		const tracks = [
			{
				src: blob(vtt([["00:00:00.000", "00:00:29.000", "Olá, bem-vindo"]])),
				srclang: "pt-BR",
				label: "Português",
			},
		];
		const screen = await render(VideoPlayer, props({ tracks }));
		await start(screen.container);
		const cc = q<HTMLButtonElement>(screen.container, ".ca-video__cc");
		expect(cc.getAttribute("aria-pressed")).toBe("false");
		expect(screen.container.querySelector(".ca-video__cue")).toBeNull();
		cc.click();
		await vi.waitFor(() =>
			expect(q(screen.container, ".ca-video__cue").textContent).toContain("Olá, bem-vindo")
		);
		expect(cc.getAttribute("aria-pressed")).toBe("true");
		const cue = q(screen.container, ".ca-video__cue").getBoundingClientRect();
		const bar = q(screen.container, ".ca-video__bar").getBoundingClientRect();
		expect(cue.bottom).toBeLessThanOrEqual(bar.top + 0.5);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		cc.click();
		await vi.waitFor(() => expect(screen.container.querySelector(".ca-video__cue")).toBeNull());
	});

	it("c toggles captions and a language list appears with several tracks", async () => {
		const tracks = [
			{
				src: blob(vtt([["00:00:00.000", "00:00:29.000", "Hello"]])),
				srclang: "en",
				label: "English",
			},
			{
				src: blob(vtt([["00:00:00.000", "00:00:29.000", "Olá"]])),
				srclang: "pt-BR",
				label: "Português",
			},
		];
		const screen = await render(VideoPlayer, props({ tracks }));
		await start(screen.container);
		key(root(screen.container), "c");
		await vi.waitFor(() =>
			expect(q(screen.container, ".ca-video__cue").textContent).toContain("Hello")
		);
		const pick = q<HTMLSelectElement>(screen.container, ".ca-video__lang");
		pick.value = "pt-BR";
		pick.dispatchEvent(new Event("change", { bubbles: true }));
		await vi.waitFor(() =>
			expect(q(screen.container, ".ca-video__cue").textContent).toContain("Olá")
		);
	});

	it("reports whole percents through onprogress and ends through onended", async () => {
		const onprogress = vi.fn();
		const onended = vi.fn();
		const screen = await render(VideoPlayer, props({ onprogress, onended }));
		await start(screen.container);
		const el = video(screen.container);
		el.currentTime = 15;
		await vi.waitFor(() => expect(onprogress).toHaveBeenCalledWith(50));
		el.currentTime = el.duration - 0.2;
		await vi.waitFor(() => expect(onended).toHaveBeenCalledTimes(1), { timeout: 4000 });
		expect(onprogress.mock.calls.every(([p]) => Number.isInteger(p) && p >= 0 && p <= 100)).toBe(
			true
		);
	});

	it("a file that cannot load shows an alert, disables controls and calls onerror", async () => {
		const onerror = vi.fn();
		const screen = await render(VideoPlayer, {
			props: { src: "data:video/mp4;base64,AAAA", title: "Missing", onerror },
		});
		playBtn(screen.container).click();
		await vi.waitFor(() => expect(screen.container.querySelector('[role="alert"]')).not.toBeNull());
		expect(onerror).toHaveBeenCalledTimes(1);
		expect(playBtn(screen.container).disabled).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("autoplay needs muted: unmuted never autoplays and warns", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const a = await render(VideoPlayer, props({ autoplay: true }));
		expect(video(a.container).autoplay).toBe(false);
		expect(warn.mock.calls.some((c) => String(c[0]).includes("muted"))).toBe(true);
		const b = await render(VideoPlayer, props({ autoplay: true, muted: true }));
		expect(video(b.container).autoplay).toBe(true);
		expect(video(b.container).muted).toBe(true);
	});

	it("reduced motion shows the poster and never autoplays", async () => {
		await reduceMotion();
		const screen = await render(VideoPlayer, props({ autoplay: true, muted: true, loop: true }));
		expect(video(screen.container).autoplay).toBe(false);
		expect(video(screen.container).paused).toBe(true);
		expect(playBtn(screen.container).getAttribute("aria-label")).toBe("Play");
	});

	it("a looping player always has a pause button", async () => {
		const screen = await render(VideoPlayer, props({ loop: true, autoplay: true, muted: true }));
		expect(video(screen.container).loop).toBe(true);
		await vi.waitFor(() =>
			expect(playBtn(screen.container).getAttribute("aria-label")).toBe("Pause")
		);
		await expect.element(playBtn(screen.container)).toBeVisible();
	});

	it("fills in the Media Session on play", async () => {
		const screen = await render(
			VideoPlayer,
			props({ title: "Help video", poster: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" })
		);
		await start(screen.container);
		await vi.waitFor(() => expect(navigator.mediaSession.metadata?.title).toBe("Help video"));
	});

	it("starting one player pauses the other", async () => {
		const a = await render(VideoPlayer, props({ title: "A" }));
		const b = await render(VideoPlayer, props({ title: "B" }));
		await start(a.container);
		await vi.waitFor(() => expect(video(a.container).paused).toBe(false));
		await start(b.container);
		await vi.waitFor(() => expect(video(a.container).paused).toBe(true));
	});
});

describe("VideoPlayer immersive (#721)", () => {
	it("a vertical video on a phone opens immersive and closes by swiping down", async () => {
		await touchScreen();
		const screen = await render(VideoPlayer, props({ aspect: "9/16" }));
		const before = root(screen.container).getBoundingClientRect();
		playBtn(screen.container).click();
		const frame = () => q<HTMLElement>(screen.container, ".ca-video__frame");
		await vi.waitFor(() =>
			expect(root(screen.container).hasAttribute("data-immersive")).toBe(true)
		);
		const r = frame().getBoundingClientRect();
		expect([Math.round(r.width), Math.round(r.height)]).toEqual([
			window.innerWidth,
			window.innerHeight,
		]);
		expect(root(screen.container).getBoundingClientRect().height).toBe(before.height);
		const fire = (type: string, y: number) =>
			frame().dispatchEvent(
				new PointerEvent(type, {
					clientX: 100,
					clientY: y,
					pointerId: 3,
					isPrimary: true,
					pointerType: "touch",
					button: 0,
					bubbles: true,
				})
			);
		fire("pointerdown", 100);
		fire("pointermove", 600);
		fire("pointerup", 600);
		await vi.waitFor(() =>
			expect(root(screen.container).hasAttribute("data-immersive")).toBe(false)
		);
		expect(video(screen.container).paused).toBe(true);
	});

	it("Escape and the close button leave immersive", async () => {
		await touchScreen();
		const screen = await render(VideoPlayer, props({ aspect: "9/16" }));
		playBtn(screen.container).click();
		await vi.waitFor(() =>
			expect(root(screen.container).hasAttribute("data-immersive")).toBe(true)
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		key(root(screen.container), "Escape");
		await vi.waitFor(() =>
			expect(root(screen.container).hasAttribute("data-immersive")).toBe(false)
		);
		playBtn(screen.container).click();
		await vi.waitFor(() =>
			expect(root(screen.container).hasAttribute("data-immersive")).toBe(true)
		);
		q<HTMLButtonElement>(screen.container, ".ca-video__close").click();
		await vi.waitFor(() =>
			expect(root(screen.container).hasAttribute("data-immersive")).toBe(false)
		);
	});

	it("a horizontal video, a desktop and immersive=false stay inline", async () => {
		await touchScreen();
		const h = await render(VideoPlayer, props({ aspect: "16/9" }));
		playBtn(h.container).click();
		await loaded(h.container);
		expect(root(h.container).hasAttribute("data-immersive")).toBe(false);
		const off = await render(VideoPlayer, props({ aspect: "9/16", immersive: false }));
		playBtn(off.container).click();
		await loaded(off.container);
		expect(root(off.container).hasAttribute("data-immersive")).toBe(false);
		await resetMedia();
		const d = await render(VideoPlayer, props({ aspect: "9/16" }));
		playBtn(d.container).click();
		await loaded(d.container);
		expect(root(d.container).hasAttribute("data-immersive")).toBe(false);
	});
});
