// ─── What a report carries besides the screenshot: the latest console lines and requests ───────
import { DEFAULT_EXCLUDE, findMaskBoxes, pixelate } from "./mask.js";
import { redactPii, redactUrl } from "./redact.js";
import { createRing } from "./ring.js";

export interface ConsoleLine {
	level: "log" | "info" | "warn" | "error" | "debug";
	/** Already redacted. */
	text: string;
	at: number;
}

export interface NetworkEntry {
	method: string;
	/** Query values hidden, credentials dropped. */
	url: string;
	/** `null` when the request failed before an answer. */
	status: number | null;
	ms: number;
	at: number;
}

export interface FeedbackCaptureOptions {
	/** Buffer sizes. Defaults: 50 console lines, 30 requests. */
	ring?: { console?: number; network?: number };
	/** Where `console` and `fetch` are patched. Default `globalThis`. */
	globals?: { console: Console; fetch?: typeof fetch };
	/** Selector of what a screenshot leaves out (your own UI). Default `[data-ca-feedback-exclude]`, which `FeedbackPanel` carries. */
	exclude?: string;
	/** Selector of what a screenshot pixelates besides the built-in set. */
	maskSelector?: string;
	/** Your own `import("html-to-image")`. Default: the library imports it by name; neither found means no screenshot. */
	htmlToImage?: () => Promise<HtmlToImageLike>;
}

/** The part of `html-to-image` the capture uses. */
export interface HtmlToImageLike {
	toCanvas(
		node: HTMLElement,
		options?: { filter?: (node: Node) => boolean; pixelRatio?: number; cacheBust?: boolean }
	): Promise<HTMLCanvasElement>;
}

export interface FeedbackCapture {
	/** Starts recording console lines and `fetch` calls. Calling it twice does nothing. */
	start(): void;
	/** Stops and puts `console` and `fetch` back. The buffers keep what they have. */
	stop(): void;
	consoleLines(): ConsoleLine[];
	networkEntries(): NetworkEntry[];
	/** A PNG of `root` (default `document.body`) without your own UI and with fields and PII pixelated, or `null` when `html-to-image` is missing or fails. Never throws; the live page is not touched. */
	screenshot(root?: HTMLElement): Promise<Blob | null>;
}

/** The library imports `html-to-image` by name at run time: a literal import would make every bundler require it (brand.ts does the same for its optional engines). */
async function importEngine(): Promise<HtmlToImageLike> {
	const name = "html-to-image";
	return (await import(/* @vite-ignore */ name)) as HtmlToImageLike;
}

const LEVELS = ["log", "info", "warn", "error", "debug"] as const;

function text(args: unknown[]): string {
	return redactPii(
		args
			.map((a) => {
				if (typeof a === "string") return a;
				if (a instanceof Error) return a.stack ?? a.message;
				try {
					return JSON.stringify(a) ?? String(a);
				} catch {
					return "[unserializable]";
				}
			})
			.join(" ")
	);
}

export function createFeedbackCapture(options: FeedbackCaptureOptions = {}): FeedbackCapture {
	const g =
		options.globals ?? (globalThis as unknown as { console: Console; fetch?: typeof fetch });
	const consoleRing = createRing<ConsoleLine>(options.ring?.console ?? 50);
	const networkRing = createRing<NetworkEntry>(options.ring?.network ?? 30);
	let restore: (() => void) | null = null;

	function start() {
		if (restore) return;
		const undo: (() => void)[] = [];
		for (const level of LEVELS) {
			const original = g.console[level];
			g.console[level] = (...args: unknown[]) => {
				consoleRing.push({ level, text: text(args), at: Date.now() });
				original.apply(g.console, args);
			};
			undo.push(() => {
				g.console[level] = original;
			});
		}
		const originalFetch = g.fetch;
		if (originalFetch) {
			g.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
				const at = Date.now();
				const started = performance.now();
				const method = (
					init?.method ?? (input instanceof Request ? input.method : "GET")
				).toUpperCase();
				const url = redactUrl(input instanceof Request ? input.url : String(input));
				try {
					const res = await originalFetch(input, init);
					networkRing.push({
						method,
						url,
						status: res.status,
						ms: Math.round(performance.now() - started),
						at,
					});
					return res;
				} catch (e) {
					networkRing.push({
						method,
						url,
						status: null,
						ms: Math.round(performance.now() - started),
						at,
					});
					throw e;
				}
			}) as typeof fetch;
			undo.push(() => {
				g.fetch = originalFetch;
			});
		}
		restore = () => {
			for (const u of undo) u();
		};
	}

	return {
		start,
		stop() {
			restore?.();
			restore = null;
		},
		consoleLines: () => consoleRing.items(),
		networkEntries: () => networkRing.items(),
		async screenshot(root = document.body) {
			const exclude = options.exclude ?? DEFAULT_EXCLUDE;
			try {
				const engine = await (options.htmlToImage ?? importEngine)();
				const at = root.getBoundingClientRect();
				// Layout is read before the engine runs, from the same page it draws.
				const boxes = findMaskBoxes(root, exclude, options.maskSelector);
				const canvas = await engine.toCanvas(root, {
					cacheBust: true,
					filter: (node) => !(node instanceof Element && node.closest(exclude)),
				});
				pixelate(canvas, boxes, { x: at.left, y: at.top }, at.width ? canvas.width / at.width : 1);
				return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
			} catch {
				// No engine, a tainted canvas or a refused import: the report goes without a picture.
				return null;
			}
		},
	};
}
