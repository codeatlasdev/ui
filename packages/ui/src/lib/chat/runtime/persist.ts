// History: saving, listing and reading conversations.
import { closeCalls } from "../reducer.js";
import { activeThread, lastRun, type Runtime, snapshotOf, type Thread } from "./context.js";

export async function refreshList(rt: Runtime) {
	const { history } = rt.options;
	if (!history || typeof window === "undefined") return;
	try {
		rt.ui.list = await history.list();
	} catch {
		activeThread(rt).historyError = "load";
	}
}

export async function save(rt: Runtime, t: Thread) {
	if (!rt.options.history?.save || !t.messages.length) return;
	try {
		await rt.options.history.save(snapshotOf(t));
		t.historyError = null;
		await refreshList(rt);
	} catch {
		t.historyError = "save";
	}
}

/** A run that was cut by a reload never finishes by itself, and nothing it started runs again. */
export function settleRestored(t: Thread) {
	const run = lastRun(t);
	if (run?.status !== "running") return;
	run.status = "failed";
	run.error = { code: "network" };
	closeCalls(t.messages, "interrupted");
}

export async function load(rt: Runtime, t: Thread, before?: string) {
	const { history } = rt.options;
	if (!history) return;
	t.loading = true;
	try {
		const signal = new AbortController().signal;
		const saved = await history.load(t.id, { before, signal });
		t.historyError = null;
		t.loaded = true;
		if (!saved) return;
		// A turn started meanwhile is never overwritten: history only adds what is not there.
		const known = new Set(t.messages.map((m) => m.id));
		const fresh = t.messages.length === 0;
		t.messages.unshift(...(saved.messages ?? []).filter((m) => !known.has(m.id)));
		const runs = new Set(t.runs.map((r) => r.runId));
		t.runs.unshift(...(saved.runs ?? []).filter((r) => !runs.has(r.runId)));
		t.before = saved.before;
		Object.assign(t.ratings, saved.ratings);
		Object.assign(t.versions, saved.versions);
		if (!fresh) return;
		t.state = saved.state ?? t.state;
		t.interrupts = saved.interrupts ?? [];
		t.undoable = saved.undoable ?? [];
		settleRestored(t);
	} catch {
		t.historyError = "load";
	} finally {
		t.loading = false;
	}
}
