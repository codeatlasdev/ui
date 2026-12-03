/**
 * What `detect`, `detectPage` and `auditAlive` share (#1691): where the page code runs, which detectors were
 * asked for, and the order of the findings. The detectors themselves stay in their own files.
 */
import type { Finding, PlaywrightPageLike } from "../detectors.js";

/** The Playwright-like page to drive, or `null` when the code runs in this window (Vitest, any DOM). */
export const pageOf = <P extends PlaywrightPageLike>(target: Window | P): P | null =>
	"evaluate" in target && typeof target.evaluate === "function" ? (target as P) : null;

/**
 * Runs `fn` where the page lives. `page.evaluate` sends only the function's source, so `fn` must not call
 * anything outside itself; in this window it is a plain call.
 */
export const runnerFor =
	(page: PlaywrightPageLike | null) =>
	<A, R>(fn: (arg: A) => R, arg?: A): Promise<R> =>
		page
			? (page.evaluate(fn as (a: never) => unknown, arg) as Promise<R>)
			: Promise.resolve(fn(arg as A));

/** The detectors asked for, `null` for all of them. An unknown name throws, so a typo never runs nothing. */
export function askedDetectors(
	asked: readonly string[] | undefined,
	known: readonly string[]
): readonly string[] | null {
	for (const name of asked ?? [])
		if (!known.includes(name)) throw new Error(`unknown detector: ${name}`);
	return asked?.length ? asked : null;
}

const RANK = { error: 0, warn: 1 };

/** Errors first, then warnings, each in the order found. */
export const bySeverity = (out: Finding[]): Finding[] =>
	out.sort((a, b) => RANK[a.severity] - RANK[b.severity]);
