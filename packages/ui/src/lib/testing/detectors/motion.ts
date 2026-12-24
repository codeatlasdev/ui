/**
 * `motion` (#2593): what `document.getAnimations()` and computed timing can say for certain. A loop that never ends
 * outside a loader; a layer that leaves no faster than it came; a layer that scales from somewhere else than its
 * trigger; under reduced motion, a layer that still moves. It opens the popup triggers of the page and closes them
 * with Escape; never a submit or destructive control (`tap-guard`). Frame rates and response times are not judged.
 *
 * Each in-page step is one function (`page.evaluate` ships only its source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";
import { escapeInPage, layerInPage, leaveInPage } from "./motion-layers.js";
import { guardInPage } from "./tap-guard.js";

type Run = <A, R>(fn: (arg: A) => R, arg?: A) => Promise<R>;

export function loopsInPage(): Finding[] {
	const w = window as unknown as { __caSel: (e: Element) => string };
	const LOADER =
		"progress,[role=progressbar],[aria-busy=true],.ca-spinner,.ca-skeleton,[data-ca-audit-ignore]";
	const seen = new Set<Element>();
	for (const a of document.getAnimations()) {
		const el = (a.effect as KeyframeEffect | null)?.target;
		if (el && a.effect?.getTiming().iterations === Number.POSITIVE_INFINITY && !el.closest(LOADER))
			seen.add(el);
	}
	return [...seen].slice(0, 5).map((el) => ({
		detector: "motion",
		rule: "motion-endless",
		severity: "warn",
		message: "an animation that never ends, outside a progress bar, spinner or skeleton",
		selector: w.__caSel(el),
	}));
}

/** Marks up to `max` closed popup triggers and returns how many. */
export function triggersInPage(max: number): number {
	const found = [
		...document.querySelectorAll<HTMLButtonElement>(
			"button[aria-haspopup]:not([aria-haspopup=false]),button[aria-expanded=false][aria-controls]"
		),
	].filter(
		(t) =>
			t.getBoundingClientRect().width > 0 &&
			!t.disabled &&
			!(t.form && t.type === "submit") &&
			t.getAttribute("data-ca-tap") !== "never" &&
			!t.closest("[inert]")
	);
	found.slice(0, max).forEach((t, i) => t.setAttribute("data-ca-motion", String(i)));
	return Math.min(found.length, max);
}

/** How many layers are opened at most. */
const MAX = 8;

/** A Playwright page: real keys and reduced motion. A window is judged under the setting it has. */
interface Driven {
	keyboard: { press(key: string): Promise<void> };
	emulateMedia?(options: { reducedMotion: "reduce" | null }): Promise<unknown>;
}

export async function act(run: Run, page: Driven | null): Promise<Finding[]> {
	const layers = async () => {
		const found: Finding[] = [];
		const n = await run(triggersInPage, MAX);
		for (let i = 0; i < n; i++) {
			found.push(...(await run(layerInPage, i)));
			// A popover closes on a real key alone.
			if (page) await page.keyboard.press("Escape");
			else await run(escapeInPage);
			found.push(...(await run(leaveInPage, i)));
		}
		return found;
	};
	const out = await run(loopsInPage);
	await run(guardInPage);
	out.push(...(await layers()));
	if (page?.emulateMedia) {
		await page.emulateMedia({ reducedMotion: "reduce" });
		try {
			out.push(...(await layers()).filter((f) => f.detector === "reduced-motion"));
		} finally {
			await page.emulateMedia({ reducedMotion: null });
		}
	}
	return out;
}
