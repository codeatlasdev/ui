// Messages that wait: offline, behind a running answer, or after Stop.
import { lastRun, type Runtime, type Thread } from "./context.js";
import { begin } from "./drive.js";

export const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;

/** Sends what waited for the network, one per idle thread; the rest follows each answer. */
export function flush(rt: Runtime) {
	for (const t of rt.threads.values()) {
		if (t.busy || lastRun(t)?.status === "waiting") continue;
		const next = t.queued.shift();
		if (next) begin(rt, t, next);
	}
}

export function sendQueued(rt: Runtime, t: Thread, id: string) {
	const at = t.queued.findIndex((q) => q.id === id);
	if (at < 0 || t.busy || offline() || lastRun(t)?.status === "waiting") return;
	begin(rt, t, t.queued.splice(at, 1)[0] as Thread["queued"][number]);
}
