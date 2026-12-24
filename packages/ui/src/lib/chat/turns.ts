// Pure: the conversation as turns.
import { textOf, versionKey } from "./reducer.js";
import { toolPart } from "./tool-part.js";
import type {
	ChatTurn,
	Message,
	PendingDecision,
	RunRecord,
	TokenUsage,
	TurnPart,
} from "./types.js";

export interface TurnSource {
	messages: readonly Message[];
	runs: readonly RunRecord[];
	pending?: readonly PendingDecision[];
	queued?: readonly { id: string; text: string }[];
	versions?: Record<string, { list: Message[][]; current: number }>;
	ratings?: Record<string, "up" | "down">;
}

/** The conversation as turns: one per question, with what answered it. */
export function toTurns(source: TurnSource): ChatTurn[] {
	const { messages, runs, pending = [], queued = [], versions, ratings } = source;
	const results = new Map<string, Message>();
	for (const m of messages) if (m.role === "tool" && m.toolCallId) results.set(m.toolCallId, m);
	const waiting = new Set(pending.map((p) => p.toolCallId));
	const turns: ChatTurn[] = [];
	let turn: ChatTurn | undefined;
	let records: RunRecord[] = [];
	let groups = new Map<string, TurnPart[]>();
	const begin = (question: Message | null, at: number) => {
		const id = question?.id ?? "start";
		records = runs.filter((r) => r.questionId === id);
		const last = records[records.length - 1];
		const usage: Required<Pick<TokenUsage, "inputTokens" | "outputTokens" | "totalTokens">> = {
			inputTokens: 0,
			outputTokens: 0,
			totalTokens: 0,
		};
		for (const r of records)
			for (const u of r.usage) {
				usage.inputTokens += u.inputTokens ?? 0;
				usage.outputTokens += u.outputTokens ?? 0;
				usage.totalTokens += u.totalTokens ?? (u.inputTokens ?? 0) + (u.outputTokens ?? 0);
			}
		const key = versionKey(messages, at);
		const version = versions && Object.hasOwn(versions, key) ? versions[key] : undefined;
		const startedAt = records[0]?.startedAt;
		turn = {
			id,
			question,
			parts: [],
			status: last?.status ?? "done",
			steps: records.flatMap((r) => r.steps),
			usage,
			startedAt,
			durationMs: last?.endedAt && startedAt ? last.endedAt - startedAt : undefined,
			error: last?.error,
			versions: version && { current: version.current + 1, total: version.list.length },
			rating: ratings?.[id],
		};
		groups = new Map();
		turns.push(turn);
	};
	/** The list a part of subagent `id` goes into, creating its group (and its parents') on first sight. */
	const group = (id: string | undefined, seen = new Set<string>()): TurnPart[] => {
		const current = turn as ChatTurn;
		if (!id || seen.has(id)) return current.parts;
		const known = groups.get(id);
		if (known) return known;
		seen.add(id);
		const record = records.findLast((r) => Object.hasOwn(r.subagents, id))?.subagents[id];
		const parts: TurnPart[] = [];
		group(record?.parent, seen).push({
			kind: "subagent",
			id,
			name: record?.name ?? "",
			status: record?.status ?? "done",
			parts,
		});
		groups.set(id, parts);
		return parts;
	};
	const took = (id: string) => {
		const record = records.find((r) => r.times && Object.hasOwn(r.times, id));
		return record?.times?.[id]?.ms;
	};
	for (let at = 0; at < messages.length; at++) {
		const m = messages[at] as Message;
		if (m.role === "user") {
			begin(m, at);
			continue;
		}
		if (m.role === "tool" || m.role === "system" || m.role === "developer") continue;
		if (!turn) begin(null, at);
		const parts = group(m.subagentRunId);
		if (m.role === "reasoning") {
			if (m.content)
				parts.push({ kind: "reasoning", id: m.id, text: m.content, durationMs: took(m.id) });
		} else if (m.role === "activity") {
			parts.push({
				kind: "activity",
				id: m.id,
				activityType: m.activityType ?? "",
				content: m.content ?? {},
			});
		} else {
			const text = textOf(m);
			if (text) parts.push({ kind: "text", id: m.id, text });
			for (const call of m.toolCalls ?? [])
				parts.push(
					toolPart(
						call,
						results.get(call.id),
						(turn as ChatTurn).status,
						waiting.has(call.id),
						took(call.id)
					)
				);
		}
	}
	for (const q of queued)
		turns.push({
			id: q.id,
			question: { id: q.id, role: "user", content: q.text },
			parts: [],
			status: "queued",
			steps: [],
			usage: {},
		});
	return turns;
}
