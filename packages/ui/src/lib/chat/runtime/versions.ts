// Answering again and editing keep what was there as a version.
import { versionKey } from "../reducer.js";
import type { Message } from "../types.js";
import { activeThread, lastRun, newId, plain, type Runtime, type Thread } from "./context.js";
import { drive } from "./drive.js";
import { save } from "./persist.js";

const questionAt = (t: Thread, id: string | undefined) =>
	id === undefined
		? t.messages.findLastIndex((m) => m.role === "user")
		: t.messages.findIndex((m) => m.id === id && m.role === "user");

function branch(rt: Runtime, t: Thread, at: number, question: Message) {
	const key = versionKey(t.messages, at);
	rt.options.history
		?.branch?.(t.id, t.messages[at]?.id ?? "")
		.catch(() => (t.historyError = "save"));
	t.versions[key] ??= { list: [[]], current: 0 };
	const version = t.versions[key] as { list: Message[][]; current: number };
	version.list[version.current] = plain(t.messages.slice(at));
	version.current = version.list.length;
	version.list.push([question]);
	t.messages.length = at;
	t.messages.push(question);
	void drive(rt, t, question.id, { context: [] });
}

/**
 * The questions that may be asked again: the ones after the last action the browser ran, since asking
 * before it would do it again. One pass for the whole thread.
 */
export function repeatable(rt: Runtime, t: Thread): Set<string> {
	const acted = new Set<string>();
	for (const m of t.messages)
		for (const call of m.toolCalls ?? [])
			if (rt.tools.get(call.function.name)?.execute) acted.add(call.id);
	const ids = new Set<string>();
	for (let i = t.messages.length - 1; i >= 0; i--) {
		const m = t.messages[i] as Message;
		if (m.role === "tool" && !m.error && acted.has(m.toolCallId as string)) break;
		if (m.role === "user") ids.add(m.id);
	}
	return ids;
}

/** Not while a run is going or waits for an answer. */
export const idle = (t: Thread) => !t.busy && lastRun(t)?.status !== "waiting";

/** Whether question `id` may be asked again now. */
const again = (rt: Runtime, t: Thread, id: string) => idle(t) && repeatable(rt, t).has(id);

export function regenerate(rt: Runtime, turnId?: string) {
	const t = activeThread(rt);
	const at = questionAt(t, turnId);
	const question = t.messages[at];
	if (!question || !again(rt, t, question.id)) return;
	// Same question, a new id: each version has its own run records.
	branch(rt, t, at, { ...plain(question), id: newId() });
}

export function edit(rt: Runtime, turnId: string, text: string) {
	const t = activeThread(rt);
	const at = questionAt(t, turnId);
	if (at < 0 || !text.trim() || !again(rt, t, turnId)) return;
	branch(rt, t, at, { id: newId(), role: "user", content: text.trim() });
}

export async function setVersion(rt: Runtime, turnId: string, n: number) {
	const t = activeThread(rt);
	const at = questionAt(t, turnId);
	const version = t.versions[versionKey(t.messages, at)];
	if (t.busy || at < 0 || !version || n < 1 || n > version.list.length) return;
	const { history } = rt.options;
	if (history?.switchVersion) {
		try {
			Object.assign(t, plain(await history.switchVersion(t.id, turnId, n)));
		} catch {
			t.historyError = "load";
		}
		return;
	}
	version.list[version.current] = plain(t.messages.slice(at));
	version.current = n - 1;
	t.messages.splice(at, Infinity, ...plain(version.list[n - 1] ?? []));
	void save(rt, t);
}
