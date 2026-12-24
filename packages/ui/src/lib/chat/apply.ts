// Pure: one event into the messages and the run record.
import { applyMessageEvent, type Chunks } from "./apply-messages.js";
import { failureFrom, type RunTarget } from "./reducer.js";
import type { AgentEvent, RunRecord, TurnSourceItem } from "./types.js";

export type { Chunks };

const isSource = (item: unknown): item is TurnSourceItem =>
	typeof (item as TurnSourceItem | null)?.title === "string";

/** When a tool call or a thought started and ended. */
function track(run: RunRecord, event: AgentEvent) {
	const start = event.type === "TOOL_CALL_START" || event.type === "REASONING_MESSAGE_START";
	const id: unknown = event.toolCallId ?? event.messageId;
	if (typeof id !== "string") return;
	run.times ??= {};
	if (start) run.times[id] = { at: Date.now() };
	else if (event.type === "TOOL_CALL_RESULT" || event.type === "REASONING_MESSAGE_END") {
		const id2: string = event.type === "TOOL_CALL_RESULT" ? event.toolCallId : id;
		const time = Object.hasOwn(run.times, id2) ? run.times[id2] : undefined;
		if (time) time.ms = Date.now() - time.at;
	}
}

/** Applies one event. Returns `true` once it ended the run (`RUN_FINISHED` or `RUN_ERROR`). */
export function applyEvent(
	to: RunTarget,
	run: RunRecord,
	event: AgentEvent,
	chunks: Chunks = {}
): boolean {
	run.received = true;
	track(run, event);
	switch (event.type) {
		case "CUSTOM":
			if (event.name === "sources" && Array.isArray(event.value)) {
				// Two statements: `??=` would hand back the raw array, not the reactive one.
				run.sources ??= [];
				run.sources.push(...event.value.filter(isSource));
			}
			break;
		case "STEP_STARTED":
			run.steps.push({ name: event.stepName, done: false });
			break;
		case "STEP_FINISHED": {
			const step = run.steps.findLast((s) => s.name === event.stepName && !s.done);
			if (step) step.done = true;
			break;
		}
		case "SUBAGENT_STARTED":
			run.subagents[event.subagentRunId] = {
				name: event.name,
				status: "running",
				parent: event.parentSubagentRunId,
			};
			break;
		case "SUBAGENT_FINISHED":
		case "SUBAGENT_ERROR": {
			const id = event.subagentRunId;
			const agent = Object.hasOwn(run.subagents, id) ? run.subagents[id] : undefined;
			if (agent) agent.status = event.type === "SUBAGENT_ERROR" ? "failed" : "done";
			break;
		}
		case "RUN_FINISHED": {
			run.usage.push(...(event.usage ?? []));
			const outcome = event.outcome;
			if (outcome?.type === "interrupt") {
				to.interrupts = outcome.interrupts;
				run.status = "waiting";
			} else if (outcome?.type === "cancelled") run.status = "stopped";
			else {
				run.status = "done";
				run.pending = outcome?.pendingToolCallIds;
			}
			return true;
		}
		case "RUN_ERROR":
			run.usage.push(...(event.usage ?? []));
			run.status = "failed";
			run.error = failureFrom(event.code, event.message);
			return true;
		default:
			applyMessageEvent(to, event, chunks);
	}
	return false;
}
