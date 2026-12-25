// The frontend tools of a run: validated, run once, released by Stop and by their time limit.
import { parsePartial } from "../json.js";
import { resultOf } from "../reducer.js";
import { validate } from "../tools.js";
import type { ChatTool, RunRecord } from "../types.js";
import { callIn, newId, plain, type Runtime, type Thread, toolOf } from "./context.js";
import { decisionOf, pendingOf } from "./pending.js";
import { save } from "./persist.js";
import { belongs } from "./person.js";

function result(t: Thread, callId: string, content: string, error?: string) {
	const message = { id: newId(), role: "tool" as const, toolCallId: callId, content };
	t.messages.push(error ? { ...message, error } : message);
}

async function limited(tool: ChatTool, input: unknown, toolCallId: string, signal: AbortSignal) {
	const limit = tool.timeoutMs ?? 30_000;
	const own = new AbortController();
	const stop = () => own.abort(signal.reason);
	signal.addEventListener("abort", stop, { once: true });
	const timer = limit > 0 ? setTimeout(() => own.abort("timeout"), limit) : undefined;
	const cut = Promise.withResolvers<never>();
	own.signal.addEventListener("abort", () => cut.reject(own.signal.reason), { once: true });
	try {
		// A tool that ignores its signal is still released.
		const run = Promise.resolve(tool.execute?.(input, { signal: own.signal, toolCallId }));
		return await Promise.race([run, cut.promise]);
	} catch (error) {
		if (own.signal.reason === "timeout") throw new Error("The tool did not respond");
		throw error;
	} finally {
		clearTimeout(timer);
		signal.removeEventListener("abort", stop);
	}
}

async function execute(rt: Runtime, t: Thread, callId: string, signal: AbortSignal) {
	const call = callIn(t, callId);
	const tool = toolOf(rt, call);
	if (!call || !tool?.execute) return result(t, callId, "Unknown tool", "Unknown tool");
	const decision = decisionOf(t, callId);
	if (decision && !decision.approved) return result(t, callId, '{"denied":true}', "denied");
	const raw = decision?.input ?? parsePartial(call.function.arguments);
	const checked = await validate(tool.inputSchema, plain(raw));
	// Nothing runs for a person who left meanwhile.
	if (!belongs(rt, t) || signal.aborted) return;
	if ("error" in checked) return result(t, callId, checked.error, checked.error);
	if (decision?.input !== undefined) call.function.arguments = JSON.stringify(decision.input);
	// Recorded before it runs: after a reload this call reads "interrupted", it never runs twice.
	void save(rt, t);
	try {
		const output = await limited(tool, checked.value, callId, signal);
		result(t, callId, typeof output === "string" ? output : JSON.stringify(output ?? null));
		if (tool.undo)
			t.undoable.push({ toolCallId: callId, until: Date.now() + (tool.undoFor ?? 10_000) });
	} catch (error) {
		if (signal.aborted) return;
		const message = error instanceof Error ? error.message : String(error);
		result(t, callId, message, message);
	}
}

/** Runs the frontend calls a run left open. `true`: their results are ready for one more run. */
export async function settle(rt: Runtime, t: Thread, run: RunRecord, signal: AbortSignal) {
	// The agent's list, or every unanswered call of a frontend tool in this turn.
	if (!run.pending) {
		const from = t.messages.findIndex((m) => m.id === run.questionId);
		run.pending = t.messages
			.slice(from + 1)
			.flatMap((m) => m.toolCalls ?? [])
			.filter((c) => rt.tools.get(c.function.name)?.execute)
			.map((c) => c.id);
	}
	const open = run.pending.filter((id) => !resultOf(t.messages, id));
	if (!open.length) return false;
	run.status = "waiting";
	if (pendingOf(rt, t).some((p) => !p.decision)) return false;
	run.status = "running";
	for (const id of open) {
		await execute(rt, t, id, signal);
		if (signal.aborted) return false;
	}
	run.status = "done";
	return true;
}
