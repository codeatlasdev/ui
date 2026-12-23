/**
 * The one worker policy of the repo's tooling (#632): `cpuCap()` is how many worker processes each tool starts
 * (the card renderers of the site build), so nothing else decides it.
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

/**
 * Steps `validate` runs at once: all of them on a GitHub runner, which does nothing else, 4 on a machine somebody works
 * on. It asks for GitHub and not for `CI`: the shell of a coding agent sets `CI` too, and each land started there ran
 * the 12 steps together, until tests that take a second ran out of their 5 s (#2532).
 */
export function gateSteps(
	total: number,
	env: Record<string, string | undefined> = process.env
): number {
	return env.GITHUB_ACTIONS ? total : Math.min(4, total);
}
