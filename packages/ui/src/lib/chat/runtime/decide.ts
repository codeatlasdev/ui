// The person's answer to a pending decision, and Undo.
import { parsePartial } from "../json.js";
import { resultOf } from "../reducer.js";
import { validate } from "../tools.js";
import type { Decision, PendingDecision, ResumeEntry } from "../types.js";
import {
	activeThread,
	callIn,
	lastRun,
	plain,
	type Runtime,
	type Thread,
	toolOf,
} from "./context.js";
import { drive } from "./drive.js";
import { pendingOf } from "./pending.js";
import { save } from "./persist.js";
import { belongs } from "./person.js";
import { acceptsInput } from "./schema.js";

function resumeEntries(rt: Runtime, t: Thread): ResumeEntry[] {
	return pendingOf(rt, t).map((p) => {
		const answer = t.decisions[p.id] as Decision;
		if (p.expired || p.source !== "interrupt") return { interruptId: p.id, status: "cancelled" };
		const payload = rt.options.resumePayload
			? rt.options.resumePayload(answer, p.interrupt)
			: { approved: answer.approved, input: answer.input };
		return { interruptId: p.id, status: "resolved", payload };
	});
}

/** Edited arguments of a frontend tool are checked before the yes is taken. */
function refused(rt: Runtime, t: Thread, target: PendingDecision, decision: Decision) {
	if (!decision.approved) return false;
	if (target.expired) return true;
	if (decision.input === undefined) return false;
	if (target.source === "interrupt")
		return !acceptsInput(target.interrupt.responseSchema, decision.input);
	const checked = validate(toolOf(rt, callIn(t, target.id))?.inputSchema, decision.input);
	return !("then" in checked) && "error" in checked;
}

export function decide(
	rt: Runtime,
	id: string,
	decision: Decision,
	t: Thread = activeThread(rt)
): boolean {
	const open = pendingOf(rt, t);
	const target = open.find((p) => p.id === id);
	const run = lastRun(t);
	if (!target || !run || t.busy || target.decision || refused(rt, t, target, decision))
		return false;
	t.decisions[id] = decision;
	if (open.some((p) => p.id !== id && !p.decision)) return true;
	if (target.source === "tool") {
		void drive(rt, t, run.questionId, { settle: run });
		return true;
	}
	const resume = plain(resumeEntries(rt, t));
	t.interrupts = [];
	run.status = "done";
	void drive(rt, t, run.questionId, { resume, context: run.context });
	return true;
}

export async function undo(rt: Runtime, toolCallId: string) {
	const t = activeThread(rt);
	const at = t.undoable.findIndex((u) => u.toolCallId === toolCallId);
	const call = callIn(t, toolCallId);
	const tool = toolOf(rt, call);
	const output = resultOf(t.messages, toolCallId);
	if (!belongs(rt, t) || at < 0 || !call || !tool?.undo || !output) return;
	const entry = t.undoable[at] as Thread["undoable"][number];
	if (entry.until <= Date.now()) return;
	t.undoable.splice(at, 1);
	try {
		await tool.undo(parsePartial(call.function.arguments), parsePartial(output.content));
		output.content = '{"undone":true}';
	} catch (error) {
		// Still undoable: the person can try again.
		t.undoable.push({ ...entry, until: Date.now() + (tool.undoFor ?? 10_000) });
		throw error;
	}
	void save(rt, t);
}
