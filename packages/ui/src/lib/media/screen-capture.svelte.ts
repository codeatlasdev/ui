/** Where a capture is. `denied` is a refusal (or a closed picker), `unsupported` a browser without the API. */
export type CaptureState =
	| "idle"
	| "requesting"
	| "live"
	| "denied"
	| "unsupported"
	| "ended"
	| "error";

/** What Chromium's `CaptureController` offers that this module uses. */
export interface CaptureControllerLike {
	setFocusBehavior(behavior: FocusBehavior): void;
}
export type FocusBehavior =
	| "no-focus-change"
	| "focus-capturing-application"
	| "focus-captured-surface";

export interface ScreenCaptureOptions {
	/** `motion` favours frame rate (video, animation), `detail` favours sharpness (text, slides). Sets `contentHint` and the frame rate. */
	hint?: "motion" | "detail";
	/** Draw the pointer in the capture. @default true */
	cursor?: boolean;
	/** Largest picture to ask for. @default { w: 1920, h: 1080 } */
	maxSize?: { w: number; h: number };
	/** Ask for the tab or system audio too. @default false */
	audio?: boolean;
	/** Injected for tests or a wrapper. `null` means the API is missing. @default navigator.mediaDevices.getDisplayMedia */
	getDisplayMedia?: ((options: DisplayMediaStreamOptions) => Promise<MediaStream>) | null;
	/** Injected for tests. @default the global RTCPeerConnection */
	RTCPeerConnection?: new (
		config?: RTCConfiguration
	) => RTCPeerConnection;
	/**
	 * Chromium `CaptureController` (or a stand-in). `setFocusBehavior` runs only after `getDisplayMedia` returned,
	 * because the browser refuses it before. `null` uses none. @default a new CaptureController where it exists
	 */
	controller?: CaptureControllerLike | null;
	/** Focus behaviour to ask for after the capture starts. @default 'no-focus-change' */
	focus?: FocusBehavior;
	/** Prefer H.264 when the peer connection is made (hardware decoders on TVs and boxes). @default false */
	preferH264?: boolean;
	/** Where a non-fatal failure goes (a refused focus behaviour, a refused codec preference). @default console.debug */
	debug?: (message: string, detail?: unknown) => void;
}

/** What the outgoing video is doing right now. */
export interface CaptureStats {
	width: number;
	height: number;
	frameRate: number;
	bytesSent: number;
	codec: string | null;
}

/** Chromium's `CaptureController` where it exists (not in the DOM typings yet), else none. */
function newController(): CaptureControllerLike | null {
	const Ctor = (globalThis as { CaptureController?: new () => CaptureControllerLike })
		.CaptureController;
	return Ctor ? new Ctor() : null;
}

const FRAME_RATE = { motion: { ideal: 30, max: 60 }, detail: { ideal: 10, max: 15 } } as const;

/**
 * Screen capture over `getDisplayMedia`, headless and reactive: read `state`, `stream` and `track` in a template.
 * Everything the browser provides is injectable, so it runs under test without a picker.
 */
export class ScreenCapture {
	state = $state<CaptureState>("idle");
	stream = $state.raw<MediaStream | null>(null);
	/** The last failure that stopped a capture (a refusal sets `state` to `denied` and keeps this too). */
	error = $state.raw<Error | null>(null);

	#options: ScreenCaptureOptions;
	#pc: RTCPeerConnection | null = null;
	#detach: (() => void) | null = null;

	constructor(options: ScreenCaptureOptions = {}) {
		this.#options = options;
	}

	#gdm() {
		const injected = this.#options.getDisplayMedia;
		if (injected !== undefined) return injected;
		const md = typeof navigator === "undefined" ? undefined : navigator.mediaDevices;
		return typeof md?.getDisplayMedia === "function" ? md.getDisplayMedia.bind(md) : null;
	}

	/** Whether this browser can capture a screen at all. */
	get supported(): boolean {
		return this.#gdm() !== null;
	}

	/** The first video track of the stream, for `TrackPreview`. */
	get track(): MediaStreamTrack | null {
		return this.stream?.getVideoTracks()[0] ?? null;
	}

	#debug(message: string, detail?: unknown) {
		(this.#options.debug ?? ((m, d) => console.debug(`[ca-ui] ${m}`, d)))(message, detail);
	}

	/**
	 * Opens the picker. Resolves with the stream; rejects with the browser's error, after setting `state`:
	 * `denied` for `NotAllowedError` (refusal or a closed picker), `unsupported` without the API, `error` otherwise.
	 */
	async start(): Promise<MediaStream> {
		const gdm = this.#gdm();
		if (!gdm) {
			const err = new DOMException(
				"Screen capture is not available in this browser",
				"NotSupportedError"
			);
			this.state = "unsupported";
			this.error = err;
			throw err;
		}
		this.stop();
		const {
			hint,
			cursor = true,
			maxSize = { w: 1920, h: 1080 },
			audio = false,
			focus = "no-focus-change",
		} = this.#options;
		const controller =
			this.#options.controller !== undefined ? this.#options.controller : newController();
		const video: Record<string, unknown> = {
			cursor: cursor ? "always" : "never",
			width: { max: maxSize.w },
			height: { max: maxSize.h },
		};
		if (hint) video.frameRate = FRAME_RATE[hint];
		const request: Record<string, unknown> = { video, audio };
		if (controller) request.controller = controller;

		this.state = "requesting";
		this.error = null;
		let stream: MediaStream;
		try {
			stream = await gdm(request as DisplayMediaStreamOptions);
		} catch (err) {
			const e = err instanceof Error ? err : new Error(String(err));
			this.state =
				e.name === "NotAllowedError"
					? "denied"
					: e.name === "NotSupportedError"
						? "unsupported"
						: "error";
			this.error = e;
			throw e;
		}
		// Only now: before the stream exists the browser throws InvalidStateError. A failure here is not the capture's.
		if (controller) {
			try {
				controller.setFocusBehavior(focus);
			} catch (err) {
				this.#debug("setFocusBehavior was refused; the capture goes on", err);
			}
		}
		if (hint) for (const t of stream.getVideoTracks()) t.contentHint = hint;
		// The capture is over when every track ended (the person pressed the browser's "Stop sharing").
		const ended = new Set<EventTarget>();
		const onEnded = (e: Event) => {
			ended.add(e.target ?? stream);
			if (ended.size < stream.getTracks().length) return;
			this.#release();
			this.state = "ended";
		};
		for (const t of stream.getTracks()) t.addEventListener("ended", onEnded);
		this.#detach = () => {
			for (const t of stream.getTracks()) t.removeEventListener("ended", onEnded);
		};
		this.stream = stream;
		this.state = "live";
		return stream;
	}

	#release() {
		this.#detach?.();
		this.#detach = null;
		this.#pc?.close();
		this.#pc = null;
		this.stream = null;
	}

	/** Stops every track, closes the peer connection and goes back to `idle`. */
	stop(): void {
		const stream = this.stream;
		this.#release();
		if (stream) for (const t of stream.getTracks()) t.stop();
		if (this.state !== "idle" && this.state !== "unsupported") this.state = "idle";
	}

	/**
	 * Adds every track of the capture to a new peer connection and returns it; signalling (offer, answer, ICE)
	 * stays with the caller. With `preferH264` the video transceiver prefers H.264 where the browser lists it.
	 */
	async connect(config?: RTCConfiguration): Promise<RTCPeerConnection> {
		const stream = this.stream;
		if (!stream) throw new Error("There is no capture to send: call start() first");
		const PC =
			this.#options.RTCPeerConnection ??
			(typeof RTCPeerConnection === "undefined" ? undefined : RTCPeerConnection);
		if (!PC) throw new DOMException("WebRTC is not available in this browser", "NotSupportedError");
		this.#pc?.close();
		const pc = new PC(config);
		for (const t of stream.getTracks()) pc.addTrack(t, stream);
		if (this.#options.preferH264) this.#preferH264(pc);
		this.#pc = pc;
		return pc;
	}

	#preferH264(pc: RTCPeerConnection) {
		try {
			const caps =
				typeof RTCRtpSender === "undefined" ? null : RTCRtpSender.getCapabilities("video");
			if (!caps) return this.#debug("H.264 preference skipped: no sender capabilities");
			const h264 = caps.codecs.filter((c) => c.mimeType.toLowerCase() === "video/h264");
			if (!h264.length)
				return this.#debug("H.264 preference skipped: the browser does not list it");
			const rest = caps.codecs.filter((c) => c.mimeType.toLowerCase() !== "video/h264");
			for (const tr of pc.getTransceivers())
				if (tr.sender.track?.kind === "video") tr.setCodecPreferences([...h264, ...rest]);
		} catch (err) {
			this.#debug("H.264 preference was refused", err);
		}
	}

	/** The outgoing video report of the connection from `connect()`, or `null` before one exists. */
	async stats(): Promise<CaptureStats | null> {
		if (!this.#pc) return null;
		const report = await this.#pc.getStats();
		const rows = [...report.values()] as Record<string, unknown>[];
		const out = rows.find((r) => r.type === "outbound-rtp" && r.kind === "video");
		if (!out) return null;
		const codec = rows.find((r) => r.type === "codec" && r.id === out.codecId);
		return {
			width: Number(out.frameWidth ?? 0),
			height: Number(out.frameHeight ?? 0),
			frameRate: Number(out.framesPerSecond ?? 0),
			bytesSent: Number(out.bytesSent ?? 0),
			codec: typeof codec?.mimeType === "string" ? codec.mimeType : null,
		};
	}
}

/** Makes a capture: `const capture = createScreenCapture({ hint: "detail" }); await capture.start();`. */
export function createScreenCapture(options: ScreenCaptureOptions = {}): ScreenCapture {
	return new ScreenCapture(options);
}
