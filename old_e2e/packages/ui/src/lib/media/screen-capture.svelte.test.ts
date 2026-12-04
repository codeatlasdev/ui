import { afterEach, describe, expect, it, vi } from "vitest";
import { createScreenCapture } from "./screen-capture.svelte.js";

/** A real stream of generated tracks: a canvas video track plus a clone standing in for audio. No network, no picker. */
function displayStream(tracks = 1): MediaStream {
	const canvas = document.createElement("canvas");
	canvas.width = 64;
	canvas.height = 36;
	canvas.getContext("2d")?.fillRect(0, 0, 64, 36);
	const stream = canvas.captureStream(5);
	for (let i = 1; i < tracks; i++)
		stream.addTrack((stream.getVideoTracks()[0] as MediaStreamTrack).clone());
	return stream;
}

const live: MediaStream[] = [];
function grant(tracks = 1) {
	return vi.fn(async (_options: unknown) => {
		const s = displayStream(tracks);
		live.push(s);
		return s;
	});
}
afterEach(() => {
	for (const s of live.splice(0)) for (const t of s.getTracks()) t.stop();
});

const videoOf = (call: unknown[]) => (call[0] as { video: Record<string, unknown> }).video;

describe("createScreenCapture (#1218)", () => {
	it("asks for the cursor with cursor=true and hides it with cursor=false", async () => {
		const on = grant();
		await createScreenCapture({ getDisplayMedia: on, cursor: true, controller: null }).start();
		expect(videoOf(on.mock.calls[0] as unknown[]).cursor).toBe("always");
		const off = grant();
		await createScreenCapture({ getDisplayMedia: off, cursor: false, controller: null }).start();
		expect(videoOf(off.mock.calls[0] as unknown[]).cursor).toBe("never");
	});

	it("limits the size to maxSize and tags the track with the hint", async () => {
		const gdm = grant();
		const cap = createScreenCapture({
			getDisplayMedia: gdm,
			hint: "detail",
			maxSize: { w: 1280, h: 720 },
			controller: null,
		});
		await cap.start();
		const v = videoOf(gdm.mock.calls[0] as unknown[]);
		expect(v.width).toEqual({ max: 1280 });
		expect(v.height).toEqual({ max: 720 });
		expect(cap.track?.contentHint).toBe("detail");
		const d = grant();
		await createScreenCapture({ getDisplayMedia: d, controller: null }).start();
		expect(videoOf(d.mock.calls[0] as unknown[]).width).toEqual({ max: 1920 });
		expect(videoOf(d.mock.calls[0] as unknown[]).cursor).toBe("always");
	});

	it("calls setFocusBehavior only after getDisplayMedia returned", async () => {
		const gdm = grant();
		const setFocusBehavior = vi.fn();
		const cap = createScreenCapture({ getDisplayMedia: gdm, controller: { setFocusBehavior } });
		expect(setFocusBehavior).not.toHaveBeenCalled();
		await cap.start();
		expect(setFocusBehavior).toHaveBeenCalledTimes(1);
		expect(setFocusBehavior).toHaveBeenCalledWith("no-focus-change");
		expect(setFocusBehavior.mock.invocationCallOrder[0]).toBeGreaterThan(
			gdm.mock.invocationCallOrder[0] as number
		);
		expect((gdm.mock.calls[0] as unknown[])[0]).toHaveProperty("controller");
	});

	it("keeps the stream when setFocusBehavior throws and reports the reason to debug only", async () => {
		const debug = vi.fn();
		const boom = new Error("too late");
		const cap = createScreenCapture({
			getDisplayMedia: grant(),
			controller: {
				setFocusBehavior: () => {
					throw boom;
				},
			},
			debug,
		});
		const stream = await cap.start();
		expect(stream.getTracks().length).toBe(1);
		expect(cap.state).toBe("live");
		expect(cap.error).toBeNull();
		expect(debug).toHaveBeenCalledTimes(1);
		expect(debug.mock.calls[0]?.[1]).toBe(boom);
	});

	it("rejects a refusal without touching the controller", async () => {
		const setFocusBehavior = vi.fn();
		const refused = vi.fn(async () => {
			throw new DOMException("Permission denied", "NotAllowedError");
		});
		const cap = createScreenCapture({ getDisplayMedia: refused, controller: { setFocusBehavior } });
		await expect(cap.start()).rejects.toMatchObject({ name: "NotAllowedError" });
		expect(setFocusBehavior).not.toHaveBeenCalled();
		expect(cap.state).toBe("denied");
		expect(cap.stream).toBeNull();
	});

	it("feature-detects: no getDisplayMedia is unsupported, not a crash", async () => {
		const none = createScreenCapture({ controller: null });
		expect(none.supported).toBe(typeof navigator.mediaDevices?.getDisplayMedia === "function");
		const bare = createScreenCapture({ getDisplayMedia: null as never, controller: null });
		expect(bare.supported).toBe(false);
		await expect(bare.start()).rejects.toMatchObject({ name: "NotSupportedError" });
		expect(bare.state).toBe("unsupported");
	});

	it("goes through requesting, live and idle", async () => {
		let release: (s: MediaStream) => void = () => {};
		const gdm = vi.fn(() => new Promise<MediaStream>((r) => (release = r)));
		const cap = createScreenCapture({ getDisplayMedia: gdm, controller: null });
		expect(cap.state).toBe("idle");
		const pending = cap.start();
		expect(cap.state).toBe("requesting");
		const s = displayStream();
		live.push(s);
		release(s);
		await pending;
		expect(cap.state).toBe("live");
		expect(cap.stream).toBe(s);
		cap.stop();
		expect(cap.state).toBe("idle");
		expect(cap.stream).toBeNull();
		expect(s.getTracks().every((t) => t.readyState === "ended")).toBe(true);
	});

	it("becomes ended when the person stops sharing from the browser", async () => {
		const cap = createScreenCapture({ getDisplayMedia: grant(), controller: null });
		await cap.start();
		(cap.track as MediaStreamTrack).dispatchEvent(new Event("ended"));
		expect(cap.state).toBe("ended");
		expect(cap.stream).toBeNull();
	});

	it("adds every track of the stream to an injected RTCPeerConnection", async () => {
		const added: MediaStreamTrack[] = [];
		const configs: unknown[] = [];
		class FakePC {
			constructor(config?: RTCConfiguration) {
				configs.push(config);
			}
			addTrack(track: MediaStreamTrack) {
				added.push(track);
				return {} as RTCRtpSender;
			}
			getTransceivers() {
				return [];
			}
			close() {}
		}
		const cap = createScreenCapture({
			getDisplayMedia: grant(2),
			RTCPeerConnection: FakePC as never,
			controller: null,
		});
		const stream = await cap.start();
		const pc = await cap.connect({ iceServers: [] });
		expect(pc).toBeInstanceOf(FakePC);
		expect(added).toEqual(stream.getTracks());
		expect(added.length).toBe(2);
		expect(configs[0]).toEqual({ iceServers: [] });
	});

	it("connect before a capture rejects", async () => {
		const cap = createScreenCapture({
			getDisplayMedia: grant(),
			RTCPeerConnection: class {} as never,
			controller: null,
		});
		await expect(cap.connect()).rejects.toThrow(/capture/i);
	});

	it("preferH264 puts H.264 first and a failure only reaches debug", async () => {
		const prefs: RTCRtpCodec[][] = [];
		class FakePC {
			addTrack() {
				return {} as RTCRtpSender;
			}
			getTransceivers() {
				return [
					{
						sender: { track: { kind: "video" } },
						setCodecPreferences: (c: RTCRtpCodec[]) => prefs.push(c),
					},
				];
			}
			close() {}
		}
		const cap = createScreenCapture({
			getDisplayMedia: grant(),
			RTCPeerConnection: FakePC as never,
			preferH264: true,
			controller: null,
		});
		await cap.start();
		await cap.connect();
		expect(prefs.length).toBe(1);
		expect(prefs[0]?.[0]?.mimeType.toLowerCase()).toBe("video/h264");

		const debug = vi.fn();
		class BrokenPC extends FakePC {
			override getTransceivers() {
				return [
					{
						sender: { track: { kind: "video" } },
						setCodecPreferences: () => {
							throw new Error("no");
						},
					},
				];
			}
		}
		const bad = createScreenCapture({
			getDisplayMedia: grant(),
			RTCPeerConnection: BrokenPC as never,
			preferH264: true,
			controller: null,
			debug,
		});
		await bad.start();
		await expect(bad.connect()).resolves.toBeDefined();
		expect(debug).toHaveBeenCalled();
	});

	it("stats reads the outbound video report", async () => {
		class FakePC {
			addTrack() {
				return {} as RTCRtpSender;
			}
			getTransceivers() {
				return [];
			}
			async getStats() {
				return new Map<string, unknown>([
					["a", { type: "codec", id: "c1", mimeType: "video/H264" }],
					[
						"b",
						{
							type: "outbound-rtp",
							kind: "video",
							codecId: "c1",
							frameWidth: 1920,
							frameHeight: 1080,
							framesPerSecond: 29,
							bytesSent: 1234,
						},
					],
				]);
			}
			close() {}
		}
		const cap = createScreenCapture({
			getDisplayMedia: grant(),
			RTCPeerConnection: FakePC as never,
			controller: null,
		});
		expect(await cap.stats()).toBeNull();
		await cap.start();
		await cap.connect();
		expect(await cap.stats()).toEqual({
			width: 1920,
			height: 1080,
			frameRate: 29,
			bytesSent: 1234,
			codec: "video/H264",
		});
	});
});
