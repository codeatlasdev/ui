/**
 * The one worker policy of the repo's tooling (#632): `cpuCap()` is how many worker processes each tool starts
 * (Vitest, the card renderers of the site build), so nothing else decides it.
 *
 *   CA_CPU_CAP   workers each tool starts (default: a quarter of the cores, at least 2)
 */
import { availableParallelism } from "node:os";

/** Workers the tooling starts per tool. Anything but a positive integer in `CA_CPU_CAP` falls back to the default. */
export function cpuCap(
	env: Record<string, string | undefined> = process.env,
	cores = availableParallelism()
): number {
	const raw = env.CA_CPU_CAP;
	if (raw !== undefined && /^[1-9]\d*$/.test(raw)) return Math.min(Number(raw), cores);
	return Math.max(2, Math.floor(cores / 4));
}
