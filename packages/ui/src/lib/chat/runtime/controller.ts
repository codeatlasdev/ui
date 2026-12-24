// The public controller over the runtime. Reactive reads go through `views`.
import { onDestroy } from "svelte";
import type { AgentChatController, ChatTurn, ContextItem, PendingDecision } from "../types.js";
import { activeThread, lastRun, type Runtime, snapshotOf } from "./context.js";
import { decide, undo } from "./decide.js";
import { retryThread } from "./drive.js";
import { statusOf } from "./pending.js";
import { save } from "./persist.js";
import { sendQueued } from "./queue.js";
import { sendTo, stopThread } from "./send.js";
import { threadMethods } from "./threads.js";
import { edit, idle, regenerate, setVersion } from "./versions.js";

export interface Views {
	turns(): ChatTurn[];
	pending(): PendingDecision[];
	repeatable(): Set<string>;
}

function reads(rt: Runtime, views: Views) {
	const t = () => activeThread(rt);
	return {
		options: rt.options,
		get turns() {
			return views.turns();
		},
		get messages() {
			return t().messages;
		},
		get status() {
			return statusOf(t());
		},
		get error() {
			const run = lastRun(t());
			return run?.status === "failed" ? (run.error ?? null) : null;
		},
		get pending() {
			return views.pending();
		},
		get uploading() {
			return t().uploading;
		},
		get queued() {
			return t().queued.map(({ id, text }) => ({ id, text }));
		},
		get state() {
			return t().state;
		},
		get threadId() {
			return rt.ui.activeId;
		},
		get threads() {
			return rt.ui.list;
		},
		get running() {
			return [...rt.threads.values()].find((thread) => thread.busy)?.id;
		},
		get loading() {
			return t().loading;
		},
		get historyError() {
			return t().historyError;
		},
		get hasEarlier() {
			return t().before !== undefined;
		},
		get contextItems() {
			return rt.contextItems();
		},
		get artifact() {
			return rt.ui.artifact;
		},
	};
}

function actions(rt: Runtime, views: Views) {
	const t = () => activeThread(rt);
	return {
		send: (input) => sendTo(rt, t(), input),
		stop: () => stopThread(rt, t()),
		retry: () => retryThread(rt, t()),
		canRegenerate: (id) => views.repeatable().has(id) && idle(t()),
		regenerate: (id) => regenerate(rt, id),
		edit: (id, text) => edit(rt, id, text),
		setVersion: (id, n) => void setVersion(rt, id, n),
		sendQueued: (id) => sendQueued(rt, t(), id),
		decide: (id, decision) => decide(rt, id, decision),
		undo: (id) => undo(rt, id),
		canUndo(toolCallId) {
			const entry = t().undoable.find((u) => u.toolCallId === toolCallId);
			return entry && entry.until > Date.now() ? entry.until : undefined;
		},
		unqueue(id) {
			const at = t().queued.findIndex((q) => q.id === id);
			if (at >= 0) t().queued.splice(at, 1);
		},
		setState(next) {
			t().state = next;
		},
		rate(turnId, value, reason) {
			const thread = t();
			if (value) thread.ratings[turnId] = value;
			else delete thread.ratings[turnId];
			const sent = rt.options.history?.feedback?.(turnId, value, reason);
			sent?.catch(() => (thread.historyError = "save"));
			void save(rt, thread);
		},
		useContext(get) {
			rt.contexts.add(get);
			const remove = () => void rt.contexts.delete(get);
			try {
				onDestroy(remove);
			} catch {
				// Outside a component the caller removes it.
			}
			return remove;
		},
		attach(item: ContextItem) {
			rt.ui.attached = [...rt.ui.attached.filter((i) => i.id !== item.id), item].slice(-5);
		},
		detach(id) {
			const { attached } = rt.ui;
			if (attached.some((i) => i.id === id)) rt.ui.attached = attached.filter((i) => i.id !== id);
			else rt.dismissed.add(id);
		},
		openArtifact(next) {
			rt.ui.artifact = next;
		},
		closeArtifact() {
			rt.ui.artifact = null;
		},
		snapshot: () => snapshotOf(t()),
		destroy() {
			for (const controller of rt.controllers.values()) controller.abort();
			rt.controllers.clear();
			for (const timer of rt.timers.values()) clearTimeout(timer);
			rt.timers.clear();
		},
	} satisfies Partial<AgentChatController> & ThisType<AgentChatController>;
}

export function controller(rt: Runtime, views: Views): AgentChatController {
	// `defineProperties` keeps the getters live; a spread would read them once.
	return Object.defineProperties(
		{ ...actions(rt, views), ...threadMethods(rt) },
		Object.getOwnPropertyDescriptors(reads(rt, views))
	) as unknown as AgentChatController;
}
