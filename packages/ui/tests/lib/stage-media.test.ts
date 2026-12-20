import { describe, expect, it, jest } from "bun:test";
import {
	stageCapabilities,
	toggleFullscreen,
	togglePictureInPicture,
} from "../../src/lib/room/media.js";

// #668: fullscreen and picture-in-picture, feature detected, with no exception on a browser without them.
function doc(extra: Record<string, unknown> = {}): Record<string, any> {
	return {
		fullscreenEnabled: true,
		fullscreenElement: null,
		exitFullscreen: jest.fn(async () => {}),
		...extra,
	};
}

describe("stageCapabilities (#668)", () => {
	it("reports what the document offers", () => {
		expect(stageCapabilities(doc({ pictureInPictureEnabled: true }))).toEqual({
			fullscreen: true,
			pictureInPicture: true,
		});
	});

	it("reports false for each missing API", () => {
		expect(stageCapabilities({})).toEqual({ fullscreen: false, pictureInPicture: false });
		expect(stageCapabilities(doc({ fullscreenEnabled: false }))).toMatchObject({
			fullscreen: false,
		});
		expect(stageCapabilities(doc({ pictureInPictureEnabled: false }))).toMatchObject({
			pictureInPicture: false,
		});
	});

	it("reads the WebKit prefix", () => {
		expect(stageCapabilities({ webkitFullscreenEnabled: true })).toMatchObject({
			fullscreen: true,
		});
	});
});

describe("toggleFullscreen (#668)", () => {
	it("enters fullscreen on the element and returns true", async () => {
		const el = { requestFullscreen: jest.fn(async () => {}) };
		expect(await toggleFullscreen(el, doc())).toBe(true);
		expect(el.requestFullscreen).toHaveBeenCalledTimes(1);
	});

	it("leaves when that element is already fullscreen and returns false", async () => {
		const el = { requestFullscreen: jest.fn(async () => {}) };
		const d = doc({ fullscreenElement: el });
		expect(await toggleFullscreen(el, d)).toBe(false);
		expect(d.exitFullscreen).toHaveBeenCalledTimes(1);
		expect(el.requestFullscreen).not.toHaveBeenCalled();
	});

	it("moves fullscreen to another element without leaving first", async () => {
		const a = { requestFullscreen: jest.fn(async () => {}) };
		const b = { requestFullscreen: jest.fn(async () => {}) };
		expect(await toggleFullscreen(b, doc({ fullscreenElement: a }))).toBe(true);
		expect(b.requestFullscreen).toHaveBeenCalledTimes(1);
	});

	it("falls back to the WebKit prefix", async () => {
		const el = { webkitRequestFullscreen: jest.fn() };
		expect(await toggleFullscreen(el, doc())).toBe(true);
		expect(el.webkitRequestFullscreen).toHaveBeenCalledTimes(1);
	});

	it("returns false instead of throwing when the API is missing or refused", async () => {
		expect(await toggleFullscreen({}, doc())).toBe(false);
		const refused = {
			requestFullscreen: jest.fn(async () => {
				throw new Error("denied");
			}),
		};
		expect(await toggleFullscreen(refused, doc())).toBe(false);
		expect(
			await toggleFullscreen({ requestFullscreen: () => {} }, doc({ fullscreenEnabled: false }))
		).toBe(false);
	});
});

describe("togglePictureInPicture (#668)", () => {
	it("enters picture-in-picture for the video and returns true", async () => {
		const video = { requestPictureInPicture: jest.fn(async () => ({})) };
		expect(await togglePictureInPicture(video, doc({ pictureInPictureEnabled: true }))).toBe(true);
		expect(video.requestPictureInPicture).toHaveBeenCalledTimes(1);
	});

	it("leaves when that video is already in picture-in-picture", async () => {
		const video = { requestPictureInPicture: jest.fn(async () => ({})) };
		const d = doc({
			pictureInPictureEnabled: true,
			pictureInPictureElement: video,
			exitPictureInPicture: jest.fn(async () => {}),
		});
		expect(await togglePictureInPicture(video, d)).toBe(false);
		expect(d.exitPictureInPicture).toHaveBeenCalledTimes(1);
	});

	it("returns false without the API, for a video that disallows it, or when refused", async () => {
		const video = { requestPictureInPicture: jest.fn(async () => ({})) };
		expect(await togglePictureInPicture(video, {})).toBe(false);
		expect(
			await togglePictureInPicture(
				{ ...video, disablePictureInPicture: true },
				doc({ pictureInPictureEnabled: true })
			)
		).toBe(false);
		const refused = {
			requestPictureInPicture: jest.fn(async () => {
				throw new Error("no");
			}),
		};
		expect(await togglePictureInPicture(refused, doc({ pictureInPictureEnabled: true }))).toBe(
			false
		);
	});
});
