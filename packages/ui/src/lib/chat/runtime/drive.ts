// The life of one question: runs, tool rounds, how it ends, and what is queued behind it.
import { closeCalls, failureFrom } from "../reducer.js";
import { HttpError } from "../transport.js";
import type { ChatFailure, ResumeEntry, RunRecord } from "../types.js";
import { lastRun, newId, plain, type Queued, type Runtime, type Thread } from "./context.js";
import { settle } from "./execute.js";
import { turnsFor } from "./pending.js";
import { save } from "./persist.js";
import { attach, stream } from "./stream.js";

interface Start {
	resume?: ResumeEntry[];
	/** A waiting run whose tools are ready. */
	settle?: RunRecord;
	context?: RunRecord["context"];
	files?: File[];
}

export function fail(run: RunRecord, failure: ChatFailure) {
	run.status = "failed";
	run.error = failure;
}

export function failureOf(error: unknown): ChatFailure {
	if (error instanceof HttpError) {
		if (error.status === 409) return { code: "run_in_progress" };
		if (error.status !== 429) return failureFrom("unknown", error.message);
		const wait = Math.min(error.retryAfter ?? 20, 120) * 1000;
		return { code: "rate_limited", retryAt: Date.now() + wait };
	}
	if (error instanceof TypeError) return { code: "network" };
	return { code: "unknown", message: error instanceof Error ? error.message : String(error) };
}

export function begin(rt: Runtime, t: Thread, item: Queued) {
	t.messages.push({ id: item.id, role: "user", content: item.text });
	const context = item.context.map((i) => ({ description: i.label, value: i.value }));
	void drive(rt, t, item.id, { files: item.files, context });
}

function newRun(t: Thread, questionId: string, startedAt: number, context: RunRecord["context"]) {
	t.runs.push({
		runId: newId(),
		questionId,
		status: "running",
		startedAt,
		steps: [],
		subagents: {},
		usage: [],
		context,
	});
	return lastRun(t) as RunRecord;
}

export async function drive(rt: Runtime, t: Thread, questionId: string, start: Start = {}) {
	const controller = new AbortController();
	const { signal } = controller;
	rt.controllers.set(t.id, controller);
	t.busy = true;
	const context = start.context ?? start.settle?.context ?? lastRun(t)?.context;
	let run = start.settle;
	const dropped = (rt.dangling.get(t.id) ?? []).map((interruptId): ResumeEntry => ({
		interruptId,
		status: "cancelled",
	}));
	rt.dangling.delete(t.id);
	let resume = dropped.length ? [...(start.resume ?? []), ...dropped] : start.resume;
	try {
		for (let round = 0; ; round++) {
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
			if (start.files?.length) {
				await attach(rt, t, questionId, start.files, signal);
				start.files = undefined;
			}
			const ended = await stream(rt, t, run, signal, resume);
			resume = undefined;
			if (signal.aborted) break;
			if (!ended) {
				fail(run, { code: "network" });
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
	if (!run) return;
	run.endedAt ??= Date.now();
	finish(rt, t, run);
}

function failed(rt: Runtime, t: Thread, run: RunRecord) {
	closeCalls(t.messages, "interrupted");
	const failure = run.error as ChatFailure;
	if (failure.code === "rate_limited" && !rt.autoRetried.has(run.questionId)) {
		rt.autoRetried.add(run.questionId);
		failure.retryAt ??= Date.now() + 20_000;
		const wait = Math.max(0, failure.retryAt - Date.now());
		rt.timers.set(
			t.id,
			setTimeout(() => retryThread(rt, t), wait)
		);
	} else delete failure.retryAt;
	rt.options.onerror?.(plain(failure));
}

function finish(rt: Runtime, t: Thread, run: RunRecord) {
	if (run.status === "failed") failed(rt, t, run);
	void save(rt, t);
	if (run.status !== "done") return;
	const turn = turnsFor(rt, t).findLast((turn) => turn.id === run.questionId);
	if (turn) rt.options.onfinish?.(turn);
	const next = t.queued.shift();
	if (next) begin(rt, t, next);
}

export function retryThread(rt: Runtime, t: Thread) {
	const run = lastRun(t);
	if (t.busy || !run || (run.status !== "failed" && run.status !== "stopped")) return;
	clearTimeout(rt.timers.get(t.id));
	const at = t.messages.findIndex((m) => m.id === run.questionId);
	if (at < 0) return;
	// Retry never repeats an action: what already succeeded stays, and the agent goes on from it.
	let keep = at;
	for (let i = at + 1; i < t.messages.length; i++)
		if (t.messages[i]?.role === "tool" && !t.messages[i]?.error) keep = i;
	t.messages.length = keep + 1;
	closeCalls(t.messages, "interrupted");
	void drive(rt, t, run.questionId, { context: run.context, resume: plain(run.resume) });
}
