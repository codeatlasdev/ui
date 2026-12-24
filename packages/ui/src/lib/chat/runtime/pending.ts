// Pending decisions are read from the run that waits, so they come back with the thread.
import { parsePartial } from "../json.js";
import { resultOf } from "../reducer.js";
import { sourcesOf } from "../sources.js";
import { approvalOf } from "../tools.js";
import { toTurns } from "../turns.js";
import type { ChatStatus, PendingDecision } from "../types.js";
import { callIn, lastRun, type Runtime, type Thread } from "./context.js";

const decisionOf = (t: Thread, id: string) =>
	Object.hasOwn(t.decisions, id) ? t.decisions[id] : undefined;

function fromInterrupts(t: Thread): PendingDecision[] {
	return t.interrupts.map((interrupt) => {
		const call = callIn(t, interrupt.toolCallId);
		const expiresAt = interrupt.expiresAt ? Date.parse(interrupt.expiresAt) : undefined;
		const schema = interrupt.responseSchema as
			| { properties?: { input?: { properties?: Record<string, unknown> } } }
			| undefined;
		const properties = schema?.properties?.input?.properties;
		return {
			source: "interrupt",
			id: interrupt.id,
			toolCallId: interrupt.toolCallId,
			interrupt,
			input: parsePartial(call?.function.arguments),
			request: {
				summary: interrupt.message || interrupt.reason,
				expiresAt,
				editable: properties ? Object.keys(properties) : undefined,
			},
			expired: expiresAt !== undefined && expiresAt <= Date.now(),
			decision: decisionOf(t, interrupt.id),
		};
	});
}

export function pendingOf(rt: Runtime, t: Thread): PendingDecision[] {
	const run = lastRun(t);
	if (run?.status !== "waiting") return [];
	if (t.interrupts.length) return fromInterrupts(t);
	return (run.pending ?? []).flatMap((callId): PendingDecision[] => {
		if (resultOf(t.messages, callId)) return [];
		const call = callIn(t, callId);
		const input = parsePartial(call?.function.arguments);
		const request = approvalOf(rt.tools.get(call?.function.name ?? ""), input);
		if (!request) return [];
		return [
			{
				source: "tool",
				id: callId,
				toolCallId: callId,
				input,
				request,
				expired: request.expiresAt !== undefined && request.expiresAt <= Date.now(),
				decision: decisionOf(t, callId),
			},
		];
	});
}

export const turnsFor = (rt: Runtime, t: Thread) =>
	toTurns({
		messages: t.messages,
		runs: t.runs,
		pending: pendingOf(rt, t),
		queued: t.queued,
		versions: t.versions,
		ratings: t.ratings,
	}).map((turn) => Object.assign(turn, { sources: sourcesOf(rt.tools, turn, t.runs) }));

export function statusOf(t: Thread): ChatStatus {
	const run = lastRun(t);
	if (t.busy) return run?.status === "running" && run.received ? "streaming" : "submitted";
	if (run?.status === "waiting") return "waiting";
	return run?.status === "failed" ? "error" : "ready";
}
