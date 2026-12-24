/** Steps side by side, at most `cap` at once; one with `needs` starts after that step passed (validate, regenerate). */
export interface Scheduled {
	name: string;
	needs?: string;
}

/** Runs every step it can, earlier ones first. Resolves to the names left out because a step they need failed. */
export async function runSteps<S extends Scheduled>(
	steps: readonly S[],
	cap: number,
	run: (step: S) => Promise<boolean>
): Promise<string[]> {
	const waiting = [...steps];
	const passed = new Set<string>();
	const failed = new Set<string>();
	const skipped: string[] = [];
	const running = new Set<Promise<void>>();
	while (waiting.length || running.size) {
		for (let i = 0; i < waiting.length && running.size < cap;) {
			const step = waiting[i];
			if (step.needs && failed.has(step.needs)) {
				failed.add(step.name);
				skipped.push(step.name);
				waiting.splice(i, 1);
			} else if (step.needs && !passed.has(step.needs)) i++;
			else {
				waiting.splice(i, 1);
				const job: Promise<void> = run(step).then((ok) => {
					(ok ? passed : failed).add(step.name);
					running.delete(job);
				});
				running.add(job);
			}
		}
		if (!running.size) break;
		await Promise.race(running);
	}
	return skipped;
}
