// `mockAgent`: a scripted AG-UI agent, so a chat works before its server exists and tests need no network.
import type { AgentEvent, ChatAgent, RunAgentInput } from "../types.js";
import { type Script, stepsFor } from "./steps.js";

export * from "./steps.js";

export interface MockAgent extends ChatAgent {
	run(input: RunAgentInput, options?: { signal?: AbortSignal }): AsyncIterable<AgentEvent>;
	/** Every input it received, oldest first. */
	readonly inputs: RunAgentInput[];
}

const chunks = (text: string) => text.match(/\S*\s*/g)?.filter(Boolean) ?? [];

export function mockAgent(script: Script, { chunkMs = 0 } = {}): MockAgent {
	const inputs: RunAgentInput[] = [];
	let id = 0;
	const next = (kind: string) => `${kind}-${++id}`;
	return {
		inputs,
		async *run(input, { signal } = {}) {
			inputs.push(input);
			const sleep = (ms: number) =>
				new Promise<void>((resolve) => {
					if (signal?.aborted) return resolve();
					const timer = ms === Number.POSITIVE_INFINITY ? undefined : setTimeout(resolve, ms);
					signal?.addEventListener(
						"abort",
						() => {
							clearTimeout(timer);
							resolve();
						},
						{ once: true }
					);
				});
			const { threadId, runId } = input;
			const pending: string[] = [];
			// Every run has its own ids, also across instances: a thread restored from history keeps them unique.
			const unique = (kind: string) => `${next(kind)}-${runId}`;
			yield { type: "RUN_STARTED", threadId, runId };
			for (const step of stepsFor(script, input)) {
				if (signal?.aborted) return;
				if (chunkMs) await sleep(chunkMs);
				if ("say" in step || "reason" in step) {
					const prefix = "say" in step ? "TEXT_MESSAGE" : "REASONING_MESSAGE";
					const messageId = unique("msg");
					yield {
						type: `${prefix}_START`,
						messageId,
						role: "say" in step ? "assistant" : "reasoning",
					};
					for (const delta of chunks("say" in step ? step.say : step.reason)) {
						if (chunkMs) await sleep(chunkMs);
						if (signal?.aborted) return;
						yield { type: `${prefix}_CONTENT`, messageId, delta };
					}
					yield { type: `${prefix}_END`, messageId };
				} else if ("tool" in step) {
					const toolCallId = unique("call");
					const args = JSON.stringify(step.args);
					yield { type: "TOOL_CALL_START", toolCallId, toolCallName: step.tool };
					const half = Math.ceil(args.length / 2);
					for (const delta of [args.slice(0, half), args.slice(half)].filter(Boolean)) {
						if (chunkMs) await sleep(chunkMs);
						if (signal?.aborted) return;
						yield { type: "TOOL_CALL_ARGS", toolCallId, delta };
					}
					yield { type: "TOOL_CALL_END", toolCallId };
					if (step.result === undefined) {
						pending.push(toolCallId);
						break;
					}
					yield {
						type: "TOOL_CALL_RESULT",
						messageId: unique("result"),
						toolCallId,
						content: JSON.stringify(step.result),
						role: "tool",
					};
				} else if ("activity" in step)
					yield {
						type: "ACTIVITY_SNAPSHOT",
						messageId: unique("activity"),
						activityType: step.activity,
						content: step.content,
					};
				else if ("state" in step) yield { type: "STATE_SNAPSHOT", snapshot: step.state };
				else if ("custom" in step) yield { type: "CUSTOM", name: step.custom, value: step.value };
				else if ("event" in step) yield step.event;
				else if ("wait" in step) await sleep(step.wait);
				else if ("hold" in step) return void (await sleep(Number.POSITIVE_INFINITY));
				else if ("drop" in step) return;
				else if ("fail" in step) {
					yield { type: "RUN_ERROR", code: step.fail, message: step.message ?? step.fail };
					return;
				} else {
					yield {
						type: "RUN_FINISHED",
						threadId,
						runId,
						outcome: { type: "interrupt", interrupts: step.interrupt },
					};
					return;
				}
			}
			yield {
				type: "RUN_FINISHED",
				threadId,
				runId,
				outcome: { type: "success", ...(pending.length && { pendingToolCallIds: pending }) },
			};
		},
	};
}
