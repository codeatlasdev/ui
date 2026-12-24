// The last step of every CI job (.github/actions/budget): fails a job whose own work took more than 30 s (#1354).
// Work is everything after checkout, minus the bun binary download the setup action times (#1521) and minus the part
// of `bun install` beyond 10 s: one runner's stalled disk took 47-50 s on the same lockfile (#1570), and a slower
// install everywhere still fails.
const LIMIT = 30;
const env = (name: string) => Number(process.env[name] ?? 0);
const start = env("CI_JOB_START");
if (!start) {
	console.error("::error::CI_JOB_START is not set: the first step after checkout must set it");
	process.exit(1);
}
const toolchain = env("CI_TOOLCHAIN_S");
const stall = Math.max(0, env("CI_INSTALL_S") - 10);
const work = Math.floor(Date.now() / 1000) - start - toolchain - stall;
console.log(
	`job work: ${work}s of ${LIMIT}s (toolchain download ${toolchain}s, install stall ${stall}s not counted)`
);
if (work > LIMIT) {
	console.log(
		`::error::this job took ${work}s, over the ${LIMIT} s CI budget (#1354). Make it faster or move the check to validate; never raise the limit.`
	);
	process.exit(1);
}
