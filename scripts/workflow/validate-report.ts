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

/** The test files with a failed test: `bun test` prints a file's name above its results (a DOM one from packages/ui). */
function failedFiles(output: string): string[] {
	const files = new Set<string>();
	let file = "";
	for (const line of Bun.stripANSI(output).split("\n")) {
		const header = /^(?:packages\/ui\/)?((?:tests|src)\/\S+\.ts):$/.exec(line);
		if (header) file = `packages/ui/${header[1]}`;
		else if (file && /^(✗|\(fail\)) /.test(line)) files.add(file);
	}
	return [...files];
}

/** The command that runs only this step, from the repo root. A test run names the files that failed. */
export function rerun(step: FailedStep): string {
	const files = failedFiles(step.output);
	if (files.length) return `bun run test ${files.join(" ")}`;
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
