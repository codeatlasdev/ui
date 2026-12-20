/**
 * Reload stability (#974): `@codeatlasdev/ui/testing/audit`. Reloads a page scrolled to N px and watches
 * it come back: the layout shift of the reload (PerformanceObserver `layout-shift`) and a CDP screencast
 * of every frame painted. The reload fails when a frame changes more than 0.5% of the pixels of the frame
 * before it (a late font, an image with no size, a banner that pushes the page, a flash of another theme)
 * or when the shift is above 0.1.
 *
 * ```ts
 * await page.goto("/docs/concepts/release-audit/");
 * const r = await reloadStability(page, { scrollY: 1800 });
 * expect(r.failures, r.failures.join("\n")).toEqual([]);
 * ```
 *
 * Chromium only (the screencast is CDP). Typed against the shape of a Playwright `Page` and never imports
 * Playwright, so it adds nothing to a consumer that does not run it.
 */
import { observeShifts } from "./detectors.js";

/** What {@link reloadStability} needs of a CDP session. */
export interface CdpSessionLike {
	send(method: string, params?: object): Promise<unknown>;
	on(event: string, handler: (params: { data: string; sessionId: number }) => void): unknown;
	detach(): Promise<void>;
}

/** What {@link reloadStability} needs of a Playwright `Page`. */
export interface ReloadPageLike {
	// Playwright's `evaluate` is generic over the function and its argument: `any` is what lets a real Page fit.
	// oxlint-disable-next-line typescript/no-explicit-any -- structural match for Playwright's generic evaluate
	evaluate: (fn: any, arg?: any) => Promise<any>;
	addInitScript: (fn: () => void) => Promise<unknown>;
	reload: (options?: {
		waitUntil?: "load" | "domcontentloaded" | "networkidle";
	}) => Promise<unknown>;
	context: () => {
		newCDPSession: (page: never) => Promise<CdpSessionLike>;
		newPage: () => Promise<{
			// oxlint-disable-next-line typescript/no-explicit-any -- structural match for Playwright's generic evaluate
			evaluate: (fn: any, arg?: any) => Promise<any>;
			close: () => Promise<void>;
		}>;
	};
}

export interface ReloadStabilityOptions {
	/** Scroll to this many px before the reload. Must be reachable: a shorter page throws. @default 0 */
	scrollY?: number;
	/** A frame may change at most this share of the pixels of the one before it. @default 0.005 */
	maxFrameChange?: number;
	/** Layout shift of the reload, at most. @default 0.1 */
	maxCls?: number;
	/** A pixel counts as changed when a colour channel moves by more than this (0 to 255). @default 8 */
	channelTolerance?: number;
	/** Resolves when the page has its data: waited on after `load`, before the quiet window. */
	ready?: (page: ReloadPageLike) => Promise<void>;
	/** The reload is over once no frame has been painted for this long, in ms. @default 500 */
	quietMs?: number;
	/** Gives up waiting for the quiet window after this long, in ms. @default 15000 */
	timeoutMs?: number;
}

export interface ReloadStabilityResult {
	ok: boolean;
	/** Layout shift of the reload. */
	cls: number;
	/** Frames painted during the reload. */
	frames: number;
	/** Share of changed pixels of each frame after the first, against the frame before it. */
	changes: number[];
	maxChange: number;
	failures: string[];
}

/** Reads the verdict from the measurements. Pure. */
export function judgeReload(
	m: { cls: number; changes: readonly number[] },
	o: Pick<ReloadStabilityOptions, "maxFrameChange" | "maxCls"> = {}
): string[] {
	const { maxFrameChange = 0.005, maxCls = 0.1 } = o;
	const failures: string[] = [];
	m.changes.forEach((share, i) => {
		if (share > maxFrameChange)
			failures.push(
				`frame ${i + 2} changed ${(share * 100).toFixed(2)}% of the pixels of the one before it (limit ${(maxFrameChange * 100).toFixed(2)}%)`
			);
	});
	if (m.cls > maxCls) failures.push(`layout shift ${m.cls.toFixed(3)} above ${maxCls}`);
	return failures;
}

/**
 * Decodes base64 PNG frames and returns, for each frame after the first, the share of pixels that
 * changed against the frame before it. Runs in a page (Playwright serialises it): self-contained.
 */
export async function diffFrames({
	frames,
	tolerance,
}: {
	frames: string[];
	tolerance: number;
}): Promise<number[]> {
	const read = async (b64: string) => {
		const bin = atob(b64);
		const bytes = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
		const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
		const c = new OffscreenCanvas(bmp.width, bmp.height);
		const ctx = c.getContext("2d", {
			willReadFrequently: true,
		}) as OffscreenCanvasRenderingContext2D;
		ctx.drawImage(bmp, 0, 0);
		return ctx.getImageData(0, 0, bmp.width, bmp.height);
	};
	const out: number[] = [];
	let prev = frames.length ? await read(frames[0]) : null;
	for (let f = 1; f < frames.length; f++) {
		const next = await read(frames[f]);
		// A different size is a different page layout: every pixel counts as changed.
		if (!prev || prev.width !== next.width || prev.height !== next.height) out.push(1);
		else {
			const a = prev.data;
			const b = next.data;
			let changed = 0;
			for (let i = 0; i < a.length; i += 4)
				if (
					Math.abs(a[i] - b[i]) > tolerance ||
					Math.abs(a[i + 1] - b[i + 1]) > tolerance ||
					Math.abs(a[i + 2] - b[i + 2]) > tolerance
				)
					changed++;
			out.push(changed / (a.length / 4));
		}
		prev = next;
	}
	return out;
}

/** Reloads the page scrolled to `scrollY` and measures how it comes back. See the file header. */
export async function reloadStability(
	page: ReloadPageLike,
	o: ReloadStabilityOptions = {}
): Promise<ReloadStabilityResult> {
	const { scrollY = 0, channelTolerance = 8, quietMs = 500, timeoutMs = 15_000 } = o;
	// Registered before the reload so the shifts of the reload are the ones seen (it persists across it).
	await page.addInitScript(observeShifts);
	await page.reload({ waitUntil: "load" });
	const reached = (await page.evaluate((y: number) => {
		window.scrollTo(0, y);
		return window.scrollY;
	}, scrollY)) as number;
	if (scrollY > 0 && reached < scrollY - 1)
		throw new Error(
			`reload stability: the page scrolls to ${reached}px, cannot reach ${scrollY}px`
		);

	const cdp = await page.context().newCDPSession(page as never);
	const frames: string[] = [];
	let lastFrameAt = Date.now();
	cdp.on("Page.screencastFrame", (p) => {
		frames.push(p.data);
		lastFrameAt = Date.now();
		void cdp.send("Page.screencastFrameAck", { sessionId: p.sessionId }).catch(() => {});
	});
	await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
	let cls = 0;
	try {
		await page.reload({ waitUntil: "load" });
		await o.ready?.(page);
		const deadline = Date.now() + timeoutMs;
		while (Date.now() - lastFrameAt < quietMs) {
			if (Date.now() > deadline)
				throw new Error(`reload stability: the page was still painting after ${timeoutMs}ms`);
			await new Promise<void>((r) => setTimeout(r, 50));
		}
		cls = (await page.evaluate(() => {
			// The log observeShifts keeps on window (a page global, typed here for the one field read).
			const log: { total: number } | undefined = Reflect.get(window, "__caShifts");
			return log?.total ?? 0;
		})) as number;
	} finally {
		await cdp.send("Page.stopScreencast").catch(() => {});
		await cdp.detach().catch(() => {});
	}

	// Decoded in a blank page of the same context, so the page under test is not touched or constrained by its CSP.
	const scratch = await page.context().newPage();
	let changes: number[];
	try {
		changes = (await scratch.evaluate(diffFrames, {
			frames,
			tolerance: channelTolerance,
		})) as number[];
	} finally {
		await scratch.close();
	}
	const failures = judgeReload({ cls, changes }, o);
	return {
		ok: failures.length === 0,
		cls,
		frames: frames.length,
		changes,
		maxChange: Math.max(0, ...changes),
		failures,
	};
}
