// One run: the input it sends and the events it reads.
import { applyEvent, type Chunks } from "../apply.js";
import { textOf } from "../reducer.js";
import { screenContext } from "../screen.js";
import { toolSpecs, validate } from "../tools.js";
import { runEvents } from "../transport.js";
import type { Message, ResumeEntry, RunAgentInput, RunRecord } from "../types.js";
import { plain, type Runtime, type Thread } from "./context.js";

/** Files become content parts of the question before its first run; a failed upload keeps them. */
export async function attach(rt: Runtime, t: Thread, questionId: string, signal: AbortSignal) {
	const question = t.messages.find((m) => m.id === questionId) as Message;
	const text = textOf(question);
	const files = t.files[questionId] ?? [];
	t.uploading = 0;
	// Loaded with the first file. If it cannot load, the run fails with Retry and the files stay.
	const { contentParts } = await import("../attachments.js");
	const parts = await contentParts(files, rt.options.attachments, signal, (fraction) => {
		t.uploading = fraction;
	});
	t.uploading = null;
	delete t.files[questionId];
	question.content = [...(text ? [{ type: "text", text }] : []), ...parts];
}

function inputOf(rt: Runtime, t: Thread, run: RunRecord, resume?: ResumeEntry[]): RunAgentInput {
	const { options } = rt;
	const screen = screenContext(options.screen);
	return plain({
		threadId: t.id,
		runId: run.runId,
		state: t.state,
		messages: t.messages.filter((m) => m.role !== "activity"),
		tools: toolSpecs(options.tools ?? []),
		context: [...(options.context?.() ?? []), ...(run.context ?? []), ...screen],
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
	{ resume, url }: { resume?: ResumeEntry[]; url?: string } = {}
): Promise<boolean> {
	const { options } = rt;
	const chunks: Chunks = {};
	let ended = false;
	for await (const event of runEvents(inputOf(rt, t, run, resume), options, signal, url)) {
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
