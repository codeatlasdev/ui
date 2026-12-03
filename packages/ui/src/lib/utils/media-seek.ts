import { clamp01 } from "./math.js";

/**
 * Seconds under a pointer on a horizontal scrubber of a `total`-second track (right-to-left aware), or
 * `undefined` while the scrubber has no width.
 */
export function scrubTime(
	scrubber: HTMLElement,
	clientX: number,
	total: number
): number | undefined {
	const r = scrubber.getBoundingClientRect();
	if (r.width <= 0) return undefined;
	const f = (clientX - r.left) / r.width;
	return clamp01(getComputedStyle(scrubber).direction === "rtl" ? 1 - f : f) * total;
}

/** Sets `currentTime`; before metadata arrives the element ignores the assignment, so apply it when it does. */
export function setMediaTime(media: HTMLMediaElement, seconds: number): void {
	if (media.readyState >= 1) media.currentTime = seconds;
	else
		media.addEventListener("loadedmetadata", () => (media.currentTime = seconds), { once: true });
}
