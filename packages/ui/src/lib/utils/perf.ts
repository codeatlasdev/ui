/** Performance preference: `auto` lets the device decide; `high` and `low` force a mode. */
export type PerfPreference = "auto" | "high" | "low";
/** Resolved performance mode, reflected to `<html data-ca-perf>`. */
export type PerfMode = "high" | "low";

export const PERF_PREFERENCES: readonly PerfPreference[] = ["auto", "high", "low"];

/** The parts of `navigator` the verdict reads; any of them may be missing (Safari has no `deviceMemory`). */
export interface PerfSignals {
	userAgent?: string;
	hardwareConcurrency?: number;
	deviceMemory?: number;
	connection?: { saveData?: boolean; effectiveType?: string };
}

/**
 * The device verdict behind `auto` (#665): true when this device should not pay for blur, large soft
 * shadows or decorative scenes. Low on any of: reduced transparency or reduced data asked for, data
 * saver or a 2G connection, 2 cores or fewer, 2 GB of memory or less, or WebKitGTK (Tauri and Epiphany
 * on Linux, where every blur re-rasterizes on the CPU). A signal the browser does not expose counts as
 * no signal. The theme init script embeds this exact function (its source text), so keep it
 * self-contained: no imports, no helpers. Use it to skip a WebGL scene too: `lowPerformance(navigator,
 * (q) => matchMedia(q).matches)`, or read `perf.mode`.
 */
export function lowPerformance(n: PerfSignals, mq: (query: string) => boolean): boolean {
	const c = n.connection || {};
	const ua = n.userAgent || "";
	return Boolean(
		mq("(prefers-reduced-transparency: reduce)") ||
			mq("(prefers-reduced-data: reduce)") ||
			c.saveData ||
			/2g/.test(c.effectiveType || "") ||
			(n.hardwareConcurrency || 8) <= 2 ||
			(n.deviceMemory || 8) <= 2 ||
			(/Linux/.test(ua) && /AppleWebKit/.test(ua) && !/Chrome|Chromium|Android/.test(ua))
	);
}
