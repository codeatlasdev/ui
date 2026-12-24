// Sending, queueing and stopping.
import { foldText } from "../../utils/search.js";
import { closeCalls, textOf } from "../reducer.js";
import type { SendInput } from "../types.js";
import { lastRun, newId, plain, type Queued, type Runtime, type Thread } from "./context.js";
import { begin } from "./drive.js";
import { save } from "./persist.js";
import { offline } from "./queue.js";

/** The same question ignoring case, accents, punctuation and spacing. */
const fold = (text: string) =>
	foldText(text)
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();

function declinePending(rt: Runtime, t: Thread, reason: "denied" | "cancelled") {
	const run = lastRun(t);
	if (run?.status !== "waiting") return;
	if (t.interrupts.length) {
		rt.dangling.set(
			t.id,
			t.interrupts.map((i) => i.id)
		);
		t.interrupts = [];
	}
	closeCalls(t.messages, reason);
	run.status = reason === "denied" ? "done" : "stopped";
}

export function sendTo(rt: Runtime, t: Thread, input: SendInput): boolean {
	const given = typeof input === "string" ? { text: input } : input;
	const text = given.text.trim();
	const files = given.files ?? [];
	if (!text && !files.length) return false;
	const context = given.context ?? plain(rt.contextItems());
	const item: Queued = { id: newId(), text, files, context };
	if (t.busy || offline()) {
		const running = t.busy ? textOf(t.messages.findLast((m) => m.role === "user")) : "";
		const same = [running, ...t.queued.map((q) => q.text)].some((q) => fold(q) === fold(text));
		if (!files.length && same) return false;
		t.queued.push(item);
	} else {
		clearTimeout(rt.timers.get(t.id));
		declinePending(rt, t, "denied");
		begin(rt, t, item);
	}
	if (!given.context) rt.ui.attached = [];
	return true;
}

export function stopThread(rt: Runtime, t: Thread) {
	clearTimeout(rt.timers.get(t.id));
	const run = lastRun(t);
	if (run?.error?.retryAt) delete run.error.retryAt;
	if (!t.busy) {
		declinePending(rt, t, "cancelled");
		return void save(rt, t);
	}
	rt.controllers.get(t.id)?.abort();
	rt.controllers.delete(t.id);
	t.busy = false;
	closeCalls(t.messages, "cancelled");
	if (run) {
		run.status = "stopped";
		run.endedAt = Date.now();
	}
	void save(rt, t);
}
