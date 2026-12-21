/** What `bun run validate` prints last: the steps that failed and the command that reruns each (#2147). */
export interface Step {
	name: string;
	cmd: string[];
	cwd?: string;
}

export interface FailedStep extends Step {
	/** stdout and stderr of the step. */
	output: string;
}

/** The command that runs only this step, from the repo root. A test run names the files that failed. */
export function rerun(step: FailedStep): string {
	const files = [
		...new Set(
			[...Bun.stripANSI(step.output).matchAll(/^(packages\/ui\/tests\/\S+\.ts):$/gm)].map(
				(m) => m[1]
			)
		),
	];
	if (files.length) return `bun test ${files.map((f) => `./${f}`).join(" ")}`;
	const [bin, sub, ...rest] = step.cmd;
	return [bin, sub, ...(step.cwd ? ["--cwd", step.cwd] : []), ...rest].join(" ");
}

/** The closing lines of a failed validate; the full output of each step is above them. */
export function failureSummary(failed: FailedStep[]): string {
	const width = Math.max(...failed.map((s) => s.name.length));
	return [
		`validate: ${failed.length} step${failed.length === 1 ? "" : "s"} failed. Rerun only what failed:`,
		...failed.map((s) => `  ✗ ${s.name.padEnd(width)}  ${rerun(s)}`),
	].join("\n");
}
