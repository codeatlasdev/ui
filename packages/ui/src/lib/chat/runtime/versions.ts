// Answering again and editing keep what was there as a version.
import { versionKey } from "../reducer.js";
import type { Message } from "../types.js";
import {
	activeThread,
	callIn,
	lastRun,
	newId,
	plain,
	type Runtime,
	type Thread,
} from "./context.js";
import { drive } from "./drive.js";
import { save } from "./persist.js";

const questionAt = (t: Thread, id: string | undefined) =>
	id === undefined
		? t.messages.findLastIndex((m) => m.role === "user")
		: t.messages.findIndex((m) => m.id === id && m.role === "user");

function branch(rt: Runtime, t: Thread, at: number, question: Message) {
	const key = versionKey(t.messages, at);
	t.versions[key] ??= { list: [[]], current: 0 };
	const version = t.versions[key] as { list: Message[][]; current: number };
	version.list[version.current] = plain(t.messages.slice(at));
	version.current = version.list.length;
	version.list.push([question]);
	t.messages.length = at;
	t.messages.push(question);
	void drive(rt, t, question.id, { context: [] });
}

/** A turn that already did something may not be asked again: it would do it again. */
export function canRegenerate(rt: Runtime, id: string) {
	const t = activeThread(rt);
	const at = questionAt(t, id);
	if (at < 0 || t.busy || lastRun(t)?.status === "waiting") return false;
	return !t.messages.slice(at).some((m) => {
		if (m.role !== "tool" || m.error) return false;
		const name = callIn(t, m.toolCallId)?.function.name ?? "";
		return Boolean(rt.tools.get(name)?.execute);
	});
}

export function regenerate(rt: Runtime, turnId?: string) {
	const t = activeThread(rt);
	const at = questionAt(t, turnId);
	const question = t.messages[at];
	if (!question || !canRegenerate(rt, question.id)) return;
	// Same question, a new id: each version has its own run records.
	branch(rt, t, at, { ...plain(question), id: newId() });
}

export function edit(rt: Runtime, turnId: string, text: string) {
	const t = activeThread(rt);
	const at = questionAt(t, turnId);
	if (at < 0 || !text.trim() || !canRegenerate(rt, turnId)) return;
	branch(rt, t, at, { id: newId(), role: "user", content: text.trim() });
}

export function setVersion(rt: Runtime, turnId: string, n: number) {
	const t = activeThread(rt);
	const at = questionAt(t, turnId);
	const version = t.versions[versionKey(t.messages, at)];
	const tail = version?.list[n - 1];
	if (t.busy || at < 0 || !version || !tail) return;
	version.list[version.current] = plain(t.messages.slice(at));
	version.current = n - 1;
	t.messages.splice(at, t.messages.length - at, ...plain(tail));
	void save(rt, t);
}
