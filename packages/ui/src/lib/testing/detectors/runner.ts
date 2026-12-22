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

/**
 * `runnerFor`, with the page at its top for each call. In this window the scroll is put back in the same task, so nothing
 * is painted and no scroll of the app in between is lost: the dev overlay runs while a person uses the page, and a Back
 * restores its position in the middle of a run (#2219). `fn` must be synchronous there.
 */
export const runnerAtTop = (page: PlaywrightPageLike | null) => {
	const run = runnerFor(page);
	return <A, R>(fn: (arg: A) => R, arg?: A): Promise<R> => {
		if (page) return run(fn, arg);
		const [left, top] = [scrollX, scrollY];
		scrollTo({ left: 0, top: 0, behavior: "instant" });
		try {
			return run(fn, arg);
		} finally {
			scrollTo({ left, top, behavior: "instant" });
		}
	};
};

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

/** What a run returns: the findings no `data-ca-audit-ignore` excuses (#2191), errors first, each in the order found. */
export async function finish(
	run: ReturnType<typeof runnerFor>,
	out: Finding[]
): Promise<Finding[]> {
	if (!out.length) return out;
	const { dropIgnored } = await import("./ignore.js"); // a clean page does not load it
	return (await dropIgnored(run, out)).sort((a, b) => RANK[a.severity] - RANK[b.severity]);
}
