// An answer still running on the server, with no replay to read: the history is read until it ends.
import { lastRun, type Runtime, type Thread } from "./context.js";

const EVERY = 3000;

export function followRunning(rt: Runtime, t: Thread, left = 100) {
	const { history } = rt.options;
	if (!history) return;
	t.busy = true;
	const read = async () => {
		const signal = new AbortController().signal;
		const saved = await history.load(t.id, { signal }).catch(() => undefined);
		// Stopped, or a new run took over, while this read was on its way.
		if (!t.busy || rt.controllers.has(t.id)) return;
		if (saved?.messages) t.messages.splice(0, t.messages.length, ...saved.messages);
		if (saved?.runs) t.runs.splice(0, t.runs.length, ...saved.runs);
		if (saved?.running !== false && left > 0) return followRunning(rt, t, left - 1);
		t.busy = false;
		const run = lastRun(t);
		if (run?.status === "running") run.status = "done";
	};
	rt.timers.set(
		t.id,
		setTimeout(() => void read(), EVERY)
	);
}
