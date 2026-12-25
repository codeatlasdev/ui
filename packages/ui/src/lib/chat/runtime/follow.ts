// An answer still running on the server, with no replay to read: the history is read until it ends.
import { lastRun, type Runtime, type Thread } from "./context.js";
import { belongs } from "./person.js";

const EVERY = 3000;

export function followRunning(rt: Runtime, t: Thread, left = 100) {
	const { history } = rt.options;
	if (!history) return;
	t.busy = true;
	const read = async () => {
		const saved = await history
			.load(t.id, { signal: new AbortController().signal })
			.catch(() => null);
		// Stopped, or a new run took over, while this read was on its way.
		if (!t.busy || rt.controllers.has(t.id) || !belongs(rt, t)) return;
		if (saved?.messages) t.messages = saved.messages;
		if (saved?.runs) t.runs = saved.runs;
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
