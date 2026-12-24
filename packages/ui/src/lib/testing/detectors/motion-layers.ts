// The in-page steps of `motion` (#2593) that open one popup and watch it leave. Each is one function
// (`page.evaluate` ships only its source), so it uses nothing from outside.
import type { Finding } from "../detectors.js";

/** Opens trigger `i`, reads the layer that appeared, closes it with Escape and reads how it leaves. */
export async function layerInPage(i: number): Promise<Finding[]> {
	const w = window as unknown as { __caSel: (e: Element) => string };
	const trigger = document.querySelector<HTMLElement>(`[data-ca-motion="${i}"]`);
	if (!trigger) return [];
	const LAYERS =
		"[role=menu],[role=listbox],[role=dialog],[role=alertdialog],dialog[open],[popover]";
	const shown = () =>
		[...document.querySelectorAll(LAYERS)].filter((l) => {
			const r = l.getBoundingClientRect();
			return r.width > 0 && r.height > 0 && getComputedStyle(l).visibility !== "hidden";
		});
	const frames = () =>
		new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
	/** The finite animations of a layer and of what is in it. */
	const of = (layer: Element) =>
		document.getAnimations().filter((a) => {
			const el = (a.effect as KeyframeEffect | null)?.target;
			return !!el && layer.contains(el) && Number.isFinite(a.effect?.getComputedTiming().endTime);
		});
	const longest = (list: Animation[]) =>
		Math.max(0, ...list.map((a) => Number(a.effect?.getComputedTiming().endTime)));
	const moves = (a: Animation, what: RegExp) =>
		(a.effect as KeyframeEffect)
			.getKeyframes()
			.some((k) => Object.keys(k).some((key) => what.test(key)));
	const before = shown();
	trigger.click();
	await frames();
	const layer = shown().find((l) => !before.includes(l));
	const out: Finding[] = [];
	const name = `"${(trigger.textContent || trigger.getAttribute("aria-label") || "").trim().slice(0, 30)}"`;
	const add = (detector: string, rule: string, message: string) =>
		out.push({ detector, rule, severity: "warn", message, selector: w.__caSel(trigger) });
	if (layer) {
		const entering = of(layer);
		const enter = longest(entering);
		const scales = entering.some((a) => moves(a, /^(scale|transform)$/));
		const travels = entering.some((a) => moves(a, /^(translate|transform|scale|top|left|inset)/));
		if (travels && enter > 1 && matchMedia("(prefers-reduced-motion: reduce)").matches)
			add(
				"reduced-motion",
				"reduced-motion-opacity-only",
				`the layer of ${name} still moves for ${Math.round(enter)} ms under reduced motion`
			);
		const origin = getComputedStyle(layer).transformOrigin.split(" ").map(Number.parseFloat);
		for (const a of entering) a.finish();
		// A centred dialog grows from its own middle.
		if (scales && !layer.matches("[aria-modal=true],dialog")) {
			const l = layer.getBoundingClientRect();
			const t = trigger.getBoundingClientRect();
			const [x, y] = [l.left + (origin[0] ?? 0), l.top + (origin[1] ?? 0)];
			const off = Math.hypot(
				Math.max(t.left - x, 0, x - t.right),
				Math.max(t.top - y, 0, y - t.bottom)
			);
			if (off > 24)
				add(
					"motion",
					"motion-origin",
					`the layer of ${name} scales from ${Math.round(off)}px away from its trigger`
				);
		}
		// What the second step, after Escape, compares with.
		Object.assign(window, { __caLayer: { layer, enter, name } });
	}
	return out;
}

/** After Escape: how the layer of `layerInPage` leaves, and the page as it was. */
export async function leaveInPage(i: number): Promise<Finding[]> {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caLayer?: { layer: Element; enter: number; name: string };
	};
	const trigger = document.querySelector<HTMLElement>(`[data-ca-motion="${i}"]`);
	const state = w.__caLayer;
	delete w.__caLayer;
	const out: Finding[] = [];
	if (!trigger) return out;
	const frames = () =>
		new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
	if (state) {
		const { layer, enter, name } = state;
		const leaving = document.getAnimations().filter((a) => {
			const el = (a.effect as KeyframeEffect | null)?.target;
			return !!el && layer.contains(el) && Number.isFinite(a.effect?.getComputedTiming().endTime);
		});
		const exit = Math.max(0, ...leaving.map((a) => Number(a.effect?.getComputedTiming().endTime)));
		if (enter > 0 && exit >= enter)
			out.push({
				detector: "motion",
				rule: "motion-exit",
				severity: "warn",
				message: `the layer of ${name} enters in ${Math.round(enter)} ms and leaves in ${Math.round(exit)} ms`,
				selector: w.__caSel(trigger),
			});
		for (const a of leaving) a.finish();
		await frames();
	}
	if (trigger.getAttribute("aria-expanded") === "true") trigger.click();
	trigger.removeAttribute("data-ca-motion");
	return out;
}

/** In a window, where no key can be sent to the browser. */
export function escapeInPage(): void {
	(document.activeElement ?? document.body).dispatchEvent(
		new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true })
	);
}
