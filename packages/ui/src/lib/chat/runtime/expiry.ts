// A request with a deadline is answered as cancelled when it passes, with or without a view.
import { lastRun, type Runtime, type Thread } from "./context.js";
import { decide } from "./decide.js";
import { pendingOf } from "./pending.js";

export function armExpiry(rt: Runtime, t: Thread) {
	if (lastRun(t)?.status !== "waiting") return;
	const open = pendingOf(rt, t).filter((p) => !p.decision && p.request.expiresAt !== undefined);
	if (!open.length) return;
	const next = Math.min(...open.map((p) => p.request.expiresAt as number));
	const wait = Math.min(Math.max(0, next - Date.now()), 2 ** 31 - 1);
	clearTimeout(rt.timers.get(t.id));
	rt.timers.set(
		t.id,
		setTimeout(() => {
			for (const p of pendingOf(rt, t))
				if (p.expired && !p.decision) decide(rt, p.id, { approved: false }, t);
			armExpiry(rt, t);
		}, wait)
	);
}
