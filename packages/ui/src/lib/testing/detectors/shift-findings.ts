// The `cls` detector: reads the log that `observeShifts` kept while the page loaded.
import type { DetectorThresholds, Finding } from "../detectors.js";
import type { ShiftLog } from "./shifts.js";

/** What `observeShifts` recorded, as one finding; none under the limit, or when it was never registered. */
export async function shiftFindings(
	run: <R>(fn: () => R) => Promise<R>,
	o: Pick<DetectorThresholds, "clsWarn" | "clsError">
): Promise<Finding[]> {
	const log = await run(() => {
		// The log is not a typed global. Elements do not leave the page, so each is named here, with the selector
		// `detect` installed.
		const w = window as unknown as { __caShifts?: ShiftLog; __caSel: (e: Element) => string };
		return w.__caShifts
			? {
					total: w.__caShifts.total,
					entries: w.__caShifts.entries.map(({ el, ...e }) => ({
						...e,
						selector: el ? w.__caSel(el) : null,
					})),
				}
			: null;
	});
	if (!log || !(log.total >= o.clsWarn)) return [];
	const [worst] = [...log.entries].sort((a, b) => b.value - a.value);
	return [
		{
			detector: "cls",
			severity: log.total >= o.clsError ? "error" : "warn",
			message: `layout shifted ${log.total.toFixed(3)} (limit ${o.clsError}); the biggest shift came from ${worst?.selector ?? "an element the browser did not name"}`,
			...(worst?.rect ? { rect: worst.rect } : {}),
			...(worst?.selector ? { selector: worst.selector } : {}),
		},
	];
}
