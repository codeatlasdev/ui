// `check --emit <agent>[-stop]`: the findings new against the session baseline, the stop rounds, the audit of the
// changed routes before a stop (#1810), and the envelope the agent's hook reads. Split from `command.ts`.
import { readBaseline, withoutBaseline } from "./baseline.ts";
import type { CheckEnv } from "./command.ts";
import { emit } from "./emit.ts";
import { spillTo } from "./spill.ts";
import { stopAudit } from "./stop-audit.ts";
import { clearStop, nextRound, readStop, stopInput, writeStop } from "./stop.ts";
import type { CheckResult } from "./types.ts";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Prints the hook envelope of `target` for `checked`; `audits` is the `stopAudit` setting of the app. */
export async function emitChecked(
	target: string,
	checked: CheckResult,
	env: CheckEnv,
	audits: boolean,
	now: number
): Promise<void> {
	const { cwd, err } = env;
	let result = checked;
	let note: string | undefined;
	const baseline = readBaseline(cwd);
	if (baseline) {
		const rest = withoutBaseline(result, baseline);
		result = rest.result;
		if (rest.hidden)
			note = `${plural(rest.hidden, "finding")} already there when the session started ${rest.hidden === 1 ? "is" : "are"} not listed.`;
	} else if (result.findings.length || result.errors.length)
		note = `No session baseline (\`codeatlas-ui check --baseline\` records one): every finding is listed, including any that were already there.`;
	const stops = target.endsWith("-stop");
	const staticClean = !result.findings.length && !result.errors.length;
	// The static findings first; only a clean tree is worth a browser (#1810).
	const audit =
		stops && audits && staticClean
			? await (env.stopAudit ?? ((d) => stopAudit(d, { git: env.git })))(cwd)
			: {};
	if (audit.note) err(audit.note);
	let stopRound: number | undefined;
	if (stops) {
		if (staticClean && !audit.block) clearStop(cwd);
		else {
			stopRound = nextRound(await stopInput(env.readStdin), readStop(cwd), now);
			writeStop(cwd, { rounds: stopRound, at: now });
		}
	}
	const text = emit(target, result, {
		stopRound,
		note,
		err,
		spill: env.spill ?? spillTo(cwd),
		command: "codeatlas-ui check --changed",
		body: audit.block,
	});
	if (text) env.out(text);
}
