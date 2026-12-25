// The life of one question: runs, tool rounds, how it ends, and what is queued behind it.
import { closeCalls } from "../reducer.js";
import type { ResumeEntry, RunRecord } from "../types.js";
import { lastRun, newId, type Queued, type Runtime, type Thread } from "./context.js";
import { settle } from "./execute.js";
import { armExpiry } from "./expiry.js";
import { fail, failed, failureOf } from "./failure.js";
import { turnsFor } from "./pending.js";
import { save } from "./persist.js";
import { belongs, cut } from "./person.js";
import { attach, stream } from "./stream.js";

interface Start {
	resume?: ResumeEntry[];
	/** A waiting run whose tools are ready. */
	settle?: RunRecord;
	/** A run still going on the server, to read again. */
	replay?: RunRecord;
	context?: RunRecord["context"];
}

export function begin(rt: Runtime, t: Thread, item: Queued) {
	t.messages.push({ id: item.id, role: "user", content: item.text });
	if (item.files.length) t.files[item.id] = item.files;
	const context = item.context.map((i) => ({ description: i.label, value: i.value }));
	void drive(rt, t, item.id, { context });
}

function newRun(t: Thread, questionId: string, startedAt: number, context: RunRecord["context"]) {
	t.runs.push({
		runId: newId(),
		questionId,
		status: "running",
		startedAt,
		from: t.messages.length,
		steps: [],
		subagents: {},
		usage: [],
		context,
	});
	return lastRun(t) as RunRecord;
}

/** A replay sends the run from its start: what it had already produced is cut first. */
function rewind(t: Thread, run: RunRecord) {
	t.messages.length = run.from ?? t.messages.length;
	Object.assign(run, { status: "running", steps: [], subagents: {}, usage: [], error: undefined });
	return run;
}

export async function drive(rt: Runtime, t: Thread, questionId: string, start: Start = {}) {
	if (!belongs(rt, t)) return;
	// Its retry, its deadline and any run before it end here.
	cut(rt, t.id);
	const controller = new AbortController();
	const { signal } = controller;
	rt.controllers.set(t.id, controller);
	t.busy = true;
	const context = start.context ?? start.settle?.context ?? lastRun(t)?.context;
	let run = start.settle;
	let replay = start.replay;
	const dropped = (rt.dangling.get(t.id) ?? []).map((interruptId): ResumeEntry => ({
		interruptId,
		status: "cancelled",
	}));
	rt.dangling.delete(t.id);
	let resume = dropped.length ? [...(start.resume ?? []), ...dropped] : start.resume;
	try {
		for (let round = 0; ; round++) {
			let url: string | undefined;
			if (replay) {
				run = rewind(t, replay);
				url = rt.options.resumeUrl?.(t.id, run.runId);
				replay = undefined;
			} else {
				if (run) {
					if (!(await settle(rt, t, run, signal))) break;
					if (round >= (rt.options.maxToolRounds ?? 8)) {
						fail(run, { code: "unknown", message: "Too many tool rounds" });
						break;
					}
				}
				run = newRun(t, questionId, run?.startedAt ?? Date.now(), context);
				if (resume) run.resume = resume;
				void save(rt, t);
				if (t.files[questionId]) await attach(rt, t, questionId, signal);
				run.from = t.messages.length;
			}
			if (signal.aborted || !belongs(rt, t)) break;
			const resumable = !url && !!rt.options.resumeUrl;
			const ended = await stream(rt, t, run, signal, { resume, url }).catch((error) => {
				if (!resumable || !(error instanceof TypeError)) throw error;
				return false;
			});
			resume = undefined;
			if (signal.aborted) break;
			if (!ended) {
				if (resumable) replay = run;
				else fail(run, { code: "network" });
				if (replay) continue;
				break;
			}
			run.endedAt = Date.now();
			if (run.status !== "done") break;
		}
	} catch (error) {
		if (!signal.aborted && run) fail(run, failureOf(error));
	}
	// A newer drive of this thread (after Stop) owns the state now.
	if (rt.controllers.get(t.id) !== controller) return;
	rt.controllers.delete(t.id);
	t.busy = false;
	t.uploading = null;
	if (!run) return;
	run.endedAt ??= Date.now();
	finish(rt, t, run);
}

function finish(rt: Runtime, t: Thread, run: RunRecord) {
	if (run.status === "failed") failed(rt, t, run, () => retryThread(rt, t));
	void save(rt, t);
	if (run.status === "waiting") return armExpiry(rt, t);
	if (run.status !== "done") return;
	const turn = turnsFor(rt, t).findLast((turn) => turn.id === run.questionId);
	if (turn) rt.options.onfinish?.(turn);
	// `onfinish` asked something: what waits goes after it.
	if (t.busy) return;
	const next = t.queued.shift();
	if (next) begin(rt, t, next);
}

export function retryThread(rt: Runtime, t: Thread) {
	const run = lastRun(t);
	if (t.busy || !run || (run.status !== "failed" && run.status !== "stopped")) return;
	const at = t.messages.findIndex((m) => m.id === run.questionId);
	if (at < 0) return;
	// Retry never repeats an action: what already succeeded stays, and the agent goes on from it.
	let keep = at;
	for (let i = at + 1; i < t.messages.length; i++)
		if (t.messages[i]?.role === "tool" && !t.messages[i]?.error) keep = i;
	t.messages.length = keep + 1;
	closeCalls(t.messages, "interrupted");
	void drive(rt, t, run.questionId, { context: run.context, resume: run.resume?.slice() });
}
