// Pure: one event into the messages and the run record.
import { applyMessageEvent, type Chunks } from "./apply-messages.js";
import { failureFrom, type RunTarget } from "./reducer.js";
import type { AgentEvent, RunRecord } from "./types.js";

export type { Chunks };

/** Applies one event. Returns `true` once it ended the run (`RUN_FINISHED` or `RUN_ERROR`). */
export function applyEvent(
	to: RunTarget,
	run: RunRecord,
	event: AgentEvent,
	chunks: Chunks = {}
): boolean {
	run.received = true;
	switch (event.type) {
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
