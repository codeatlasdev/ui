/**
 * `bun run audit:deps` (#2814): `bun audit`, judged by `advisories.ts`. CI runs it when `bun.lock` changes and weekly.
 * An accepted advisory is a line of `accepted-advisories.json` with its reason and the day it stops holding.
 */
import { cli } from "../lib/cli.ts";
import { die, run } from "../lib/proc.ts";
import accepted from "./accepted-advisories.json";
import { judge } from "./advisories.ts";

const { flags } = cli({
	usage: `usage: bun run audit:deps   bun audit; fails on a high or critical advisory nobody accepted
  --json   { failed, listed }`,
	options: { json: { type: "boolean" } },
});

const audit = run("bun", ["audit", "--json"], { check: false });
let report: Parameters<typeof judge>[0];
try {
	report = JSON.parse(audit.out);
} catch {
	die(`bun audit gave no report (${audit.code})\n${audit.out}${audit.err}`);
}
const { failed, listed } = judge(report, accepted, new Date().toISOString().slice(0, 10));
if (flags.json) {
	console.log(JSON.stringify({ failed, listed }, null, 2));
	process.exit(failed.length ? 1 : 0);
}
for (const f of [...failed, ...listed])
	console.log(`${f.severity}  ${f.name}  ${f.id}  ${f.title}\n    ${f.why}`);
if (failed.length)
	die(
		`\n${failed.length} advisories fail: update the package, or accept each with a reason and a date`
	);
console.log(`\naudit:deps passed (${listed.length} listed)`);
