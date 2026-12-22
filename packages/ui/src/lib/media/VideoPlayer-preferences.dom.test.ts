import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { q } from "../../../tests/_helpers/dom";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import VideoPlayer from "./VideoPlayer.svelte";

const media = HTMLMediaElement.prototype;
const realPlay = media.play;
beforeAll(() => {
	media.play = function (this: HTMLMediaElement) {
		Object.defineProperty(this, "readyState", { value: 1, configurable: true });
		this.dispatchEvent(new Event("play"));
		this.dispatchEvent(new Event("loadedmetadata"));
		return Promise.resolve();
	};
});
afterAll(() => {
	media.play = realPlay;
	Reflect.deleteProperty(document, "pictureInPictureEnabled");
});

const mount = (props: Record<string, unknown> = {}) => {
	const screen = render(VideoPlayer, { src: "/v.mp4", duration: 30, ...props });
	const find = <T extends Element = HTMLElement>(sel: string) =>
		screen.container.querySelector<T>(sel);
	return { ...screen, find, video: q(screen.container, "video") as HTMLVideoElement };
};

describe("VideoPlayer start position (#2345)", () => {
	it("goes to startAt on first play, and not again", async () => {
		const { container, video } = mount({ startAt: 12 });
		await click(q(container, ".ca-video__play"));
		await until(() => video.currentTime === 12 || undefined);
		video.currentTime = 20;
		video.dispatchEvent(new Event("loadedmetadata"));
		expect(video.currentTime).toBe(20);
	});
});

describe("VideoPlayer volume", () => {
	it("is a native range, named, shown only when volume is given", async () => {
		expect(mount().find("input[type=range]")).toBeNull();
		const heard: unknown[] = [];
		const { find, video, container } = mount({
			volume: 0.5,
			muted: true,
			onpreferencechange: (p: unknown) => heard.push(p),
		});
		const range = find<HTMLInputElement>("input[type=range]")!;
		expect(range.getAttribute("aria-label")).toBe("Volume");
		expect(range.value).toBe("0");
		range.value = "0.8";
		range.dispatchEvent(new Event("input", { bubbles: true }));
		await until(() => video.volume === 0.8 || undefined);
		expect(video.muted).toBe(false);
		expect(range.getAttribute("aria-valuetext")).toBe("80%");
		expect(heard).toEqual([{ rate: 1, captions: false, muted: false, volume: 0.8 }]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("VideoPlayer preferences", () => {
	it("starts from the given rate, captions and mute and reports each change", async () => {
		const heard: unknown[] = [];
		const { find, video } = mount({
			rate: 1.25,
			captions: true,
			muted: true,
			tracks: [{ src: "data:text/vtt,WEBVTT", srclang: "en", label: "English" }],
			onpreferencechange: (p: unknown) => heard.push(p),
		});
		expect(video.playbackRate).toBe(1.25);
		expect(find(".ca-video__cc")!.getAttribute("aria-pressed")).toBe("true");
		await click(find(".ca-video__rate")!);
		await click(find(".ca-video__cc")!);
		await click(find(".ca-video__mute")!);
		expect(heard).toEqual([
			{ rate: 1.5, captions: true, muted: true, volume: undefined },
			{ rate: 1.5, captions: false, muted: true, volume: undefined },
			{ rate: 1.5, captions: false, muted: false, volume: undefined },
		]);
	});
});

describe("VideoPlayer picture-in-picture", () => {
	const enabled = (value: boolean) =>
		Object.defineProperty(document, "pictureInPictureEnabled", { value, configurable: true });

	it("has no button unless asked and supported", () => {
		enabled(true);
		expect(mount().find(".ca-video__pip")).toBeNull();
		enabled(false);
		expect(mount({ pip: true }).find(".ca-video__pip")).toBeNull();
	});

	it("asks the video for picture-in-picture", async () => {
		enabled(true);
		const { find, video, container } = mount({ pip: true });
		let asked = 0;
		video.requestPictureInPicture = () => {
			asked++;
			return Promise.resolve({} as PictureInPictureWindow);
		};
		Object.defineProperty(video, "readyState", { value: 1, configurable: true });
		await click(find(".ca-video__pip")!);
		await until(() => asked === 1 || undefined);
		video.dispatchEvent(new Event("enterpictureinpicture"));
		await until(() => find(".ca-video__pip")!.getAttribute("aria-pressed") === "true" || undefined);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
