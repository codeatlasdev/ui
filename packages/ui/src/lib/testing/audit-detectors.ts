/**
 * Detectors of the release audit as pure functions over MEASURED data (#1071): `@codeatlasdev/ui/testing/audit`.
 * The measuring runs in the page ({@link observeTheme}, `collectFocusStops` of `audit-focus.ts`, `observeShifts` of
 * `@codeatlasdev/ui/testing/detectors`); what decides is here, so it is tested without a browser and
 * calibrated in one place. Each carries the false positive a real audit of 456 visits taught.
 */

import { collectFocusStops, type FocusPageLike, focusFindings } from "./audit-focus.js";
import type { Finding } from "./detectors.js";
import type { AuditSeverity, DetectorFinding } from "./release-audit.js";

/** The ids the audit's measured detectors report under (`cls` is also a {@link DETECTORS} name). */
export const AUDIT_DETECTORS = [
	"cls",
	"theme-flash",
	"focus-offscreen",
	"focus-indicator",
] as const;

/** Turns a list of messages into findings of one rule (the strings the Playwright snippets of the guide return). */
export function fromMessages(
	rule: string,
	messages: readonly string[],
	severity: AuditSeverity = "serious"
): DetectorFinding[] {
	return messages.map((message) => ({ rule, severity, message }));
}

/** Findings of `detect()` / the alive detectors as audit findings: `error` is serious, `warn` is moderate. */
export function fromDetect(findings: readonly Finding[]): DetectorFinding[] {
	return findings.map((f) => ({
		rule: f.detector,
		severity: f.severity === "error" ? "serious" : "moderate",
		message: f.message,
		selector: f.selector,
	}));
}

// ---- theme flash ----------------------------------------------------------------------------------

/** The `background-color` of `html` at one animation frame. `t` is `performance.now()`. */
export interface ThemeFrame {
	t: number;
	background: string;
}

type Rgba = [number, number, number, number];

function parseColor(css: string): Rgba | null {
	const s = css.trim().toLowerCase();
	if (s === "transparent") return [0, 0, 0, 0];
	const fn = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(s);
	if (fn) {
		const a =
			fn[4] === undefined
				? 1
				: fn[4].endsWith("%")
					? Number.parseFloat(fn[4]) / 100
					: Number(fn[4]);
		return [Number(fn[1]), Number(fn[2]), Number(fn[3]), a];
	}
	const hex = /^#([\da-f]{3}|[\da-f]{6})$/.exec(s);
	if (hex) {
		const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
		return [
			Number.parseInt(h.slice(0, 2), 16),
			Number.parseInt(h.slice(2, 4), 16),
			Number.parseInt(h.slice(4, 6), 16),
			1,
		];
	}
	return null;
}

const transparent = (css: string) => parseColor(css)?.[3] === 0;

function sameColor(a: string, b: string, tolerance: number): boolean {
	const x = parseColor(a);
	const y = parseColor(b);
	if (!x || !y) return a.trim() === b.trim();
	return x.every((v, i) => Math.abs(v - y[i]) <= (i === 3 ? 0.01 : tolerance));
}

/**
 * The theme must not change after the first paint. The reference is the background of `html` at the FIRST
 * PAINT, not the first frame: a frame before the first paint is not on screen, and the transparent one the
 * page starts with produced 108 false findings. A reference that is itself transparent waits for the first
 * opaque frame. One finding: the first frame that differs.
 */
export function themeFlashFindings(input: {
	firstPaintAt: number;
	frames: readonly ThemeFrame[];
	/** Largest difference of a colour channel (0 to 255) still counted as the same colour. @default 2 */
	tolerance?: number;
}): DetectorFinding[] {
	const { tolerance = 2 } = input;
	const shown = input.frames.filter((f) => f.t >= input.firstPaintAt);
	const reference = shown.find((f) => !transparent(f.background));
	if (!reference) return [];
	const flash = shown.find(
		(f) => f.t > reference.t && !sameColor(f.background, reference.background, tolerance)
	);
	if (!flash) return [];
	return [
		{
			rule: "theme-flash",
			severity: "serious",
			selector: "html",
			message: `html background was ${reference.background} at first paint and ${flash.background} at ${Math.round(flash.t)} ms`,
		},
	];
}

/**
 * Page side of {@link themeFlashFindings}: records the `html` background on every frame for `ms`
 * (3000 by default). Register it BEFORE navigation: `page.addInitScript(observeTheme)`. Self-contained.
 */
export function observeTheme(): void {
	const w = window as unknown as { __caTheme?: { frames: ThemeFrame[] } };
	if (w.__caTheme) return;
	const rec: { frames: ThemeFrame[] } = { frames: [] };
	w.__caTheme = rec;
	const tick = (t: number) => {
		rec.frames.push({ t, background: getComputedStyle(document.documentElement).backgroundColor });
		if (t < 3000) requestAnimationFrame(tick);
	};
	requestAnimationFrame(tick);
}

/** The recording of {@link observeTheme} and the time of the first paint, read from the page. */
export function readTheme(): { firstPaintAt: number; frames: ThemeFrame[] } {
	const w = window as unknown as { __caTheme?: { frames: ThemeFrame[] } };
	const paint = performance.getEntriesByName("first-paint")[0];
	return { firstPaintAt: paint?.startTime ?? 0, frames: w.__caTheme?.frames ?? [] };
}

// ---- layout shift ---------------------------------------------------------------------------------

/**
 * Layout shift above `max` (0.1). Chromium reports it itself (`native`). WebKit has no `layout-shift`
 * entry and `observeShifts` estimates it there, so an estimate is only a `moderate` note: confirm in Chromium.
 */
export function clsFindings(input: {
	total: number;
	native: boolean;
	max?: number;
}): DetectorFinding[] {
	const { max = 0.1 } = input;
	if (input.total <= max) return [];
	return [
		{
			rule: "cls",
			severity: input.native ? "serious" : "moderate",
			message: `layout shift ${input.total.toFixed(3)} above ${max}${input.native ? "" : " (estimated: this browser has no layout-shift entry)"}`,
		},
	];
}

/** The shift log of `observeShifts`, read from the page. Self-contained. */
export function readShifts(): { total: number; native: boolean } {
	const w = window as unknown as { __caShifts?: { total: number; native: boolean } };
	return { total: w.__caShifts?.total ?? 0, native: w.__caShifts?.native ?? false };
}

// ---- the three above, ready for `defineAudit({ detectors })` ---------------------------------------------

/** What the ready-made detectors need of a Playwright `Page`. */
export interface MeasuredPage extends FocusPageLike {
	viewportSize(): { width: number; height: number } | null;
}

/** `theme-flash`: needs {@link observeTheme}, which `defineAudit` registers before every visit. */
export async function themeFlash(page: MeasuredPage): Promise<DetectorFinding[]> {
	return themeFlashFindings(await page.evaluate(readTheme));
}

/** `focus-offscreen` and `focus-indicator` along the Tab order. */
export async function focus(page: MeasuredPage, max = 40): Promise<DetectorFinding[]> {
	const viewport = page.viewportSize();
	if (!viewport) throw new Error("focus: the page has no viewport size");
	return focusFindings({ viewport, stops: await collectFocusStops(page, max) });
}

/** `cls`: needs `observeShifts`, which `defineAudit` registers before every visit. */
export async function cls(page: MeasuredPage, max?: number): Promise<DetectorFinding[]> {
	return clsFindings({ ...(await page.evaluate(readShifts)), max });
}
