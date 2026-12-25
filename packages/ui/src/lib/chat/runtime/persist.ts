// History: saving, listing and reading conversations.
import { closeCalls } from "../reducer.js";
import { activeThread, lastRun, type Runtime, snapshotOf, type Thread } from "./context.js";
import { drive } from "./drive.js";
import { armExpiry } from "./expiry.js";
import { followRunning } from "./follow.js";
import { belongs, sync } from "./person.js";
import { remember } from "./remember.js";

export async function refreshList(rt: Runtime) {
	const { history } = rt.options;
	if (!history) return;
	const { owner } = rt;
	const list = await history.list().catch(() => null);
	sync(rt);
	// The answer to somebody who left.
	if (rt.owner !== owner) return;
	if (list) rt.ui.list = list;
	else activeThread(rt).historyError = "load";
}

export async function save(rt: Runtime, t: Thread) {
	// A thread that left with the person who wrote it is not saved for the next one.
	if (!rt.options.history?.save || !t.messages.length || !belongs(rt, t)) return;
	try {
		remember(rt, t);
		await rt.options.history.save(snapshotOf(t));
		t.historyError = null;
		await refreshList(rt);
	} catch {
		t.historyError = "save";
	}
}

/** A run that was cut by a reload never finishes by itself, and nothing it started runs again. */
export function settleRestored(rt: Runtime, t: Thread, running?: boolean) {
	// Stored turns show no times.
	for (const run of t.runs) delete run.times;
	const run = lastRun(t);
	if (run?.status === "waiting") return armExpiry(rt, t);
	if (run?.status !== "running") return running ? followRunning(rt, t) : undefined;
	// A run whose stream had ended was running a tool here: replaying it would run the tool again.
	if (rt.options.resumeUrl && run.endedAt === undefined)
		return void drive(rt, t, run.questionId, { replay: run });
	if (running) return followRunning(rt, t);
	run.status = "failed";
	run.error = { code: "network" };
	closeCalls(t.messages, "interrupted");
}

/** Puts before `now` what of `saved` is not in it. */
function older<T>(now: T[], saved: T[] | null | undefined, id: (item: T) => string) {
	const known = new Set(now.map(id));
	now.unshift(...(saved ?? []).filter((item) => !known.has(id(item))));
}

export async function load(rt: Runtime, t: Thread, before?: string) {
	const { history } = rt.options;
	if (!history) return;
	t.loading = true;
	try {
		const saved = await history.load(t.id, { before, signal: new AbortController().signal });
		if (!belongs(rt, t)) return;
		t.historyError = null;
		t.loaded = true;
		if (!saved) return;
		// A turn started meanwhile is never overwritten: history only adds what is not there.
		const fresh = t.messages.length === 0;
		older(t.messages, saved.messages, (m) => m.id);
		older(t.runs, saved.runs, (r) => r.runId);
		t.before = saved.before;
		Object.assign(t.ratings, saved.ratings);
		Object.assign(t.versions, saved.versions);
		if (!fresh) return;
		t.state = saved.state ?? t.state;
		t.interrupts = saved.interrupts ?? [];
		t.undoable = saved.undoable ?? [];
		settleRestored(rt, t, saved.running);
	} catch {
		t.historyError = "load";
	} finally {
		t.loading = false;
	}
}
