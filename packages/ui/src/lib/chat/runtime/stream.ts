// One run: the input it sends and the events it reads.
import { applyEvent, type Chunks } from "../apply.js";
import { contentParts } from "../attachments.js";
import { textOf } from "../reducer.js";
import { toolSpecs, validate } from "../tools.js";
import { runEvents } from "../transport.js";
import type { Message, ResumeEntry, RunAgentInput, RunRecord } from "../types.js";
import { plain, type Runtime, type Thread } from "./context.js";

/** Files become content parts of the question before its first run. */
export async function attach(
	rt: Runtime,
	t: Thread,
	questionId: string,
	files: File[],
	signal: AbortSignal
) {
	const question = t.messages.find((m) => m.id === questionId) as Message;
	const text = textOf(question);
	const parts = await contentParts(files, rt.options.attachments, signal);
	question.content = [...(text ? [{ type: "text", text }] : []), ...parts];
}

function inputOf(rt: Runtime, t: Thread, run: RunRecord, resume?: ResumeEntry[]): RunAgentInput {
	const { options } = rt;
	return plain({
		threadId: t.id,
		runId: run.runId,
		state: t.state,
		messages: t.messages.filter((m) => m.role !== "activity"),
		tools: toolSpecs(options.tools ?? []),
		context: [...(options.context?.() ?? []), ...(run.context ?? [])],
		forwardedProps: options.forwardedProps?.() ?? {},
		resume,
	});
}

/** `false`: the stream ended without saying how the run went. */
export async function stream(
	rt: Runtime,
	t: Thread,
	run: RunRecord,
	signal: AbortSignal,
	resume?: ResumeEntry[]
): Promise<boolean> {
	const { options } = rt;
	const chunks: Chunks = {};
	let ended = false;
	for await (const event of runEvents(inputOf(rt, t, run, resume), options, signal)) {
		if (signal.aborted) break;
		if (event.type === "CUSTOM") options.oncustom?.(event.name, event.value, t.id);
		const before = t.state;
		ended = applyEvent(t, run, event, chunks) || ended;
		if (t.state === before || !options.stateSchema) continue;
		const checked = await validate(options.stateSchema, plain(t.state));
		if (!("error" in checked)) continue;
		t.state = before;
		options.onerror?.({ code: "unknown", message: checked.error });
	}
	return ended;
}
