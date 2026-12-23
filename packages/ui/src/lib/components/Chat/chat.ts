// ─── Shared types and helpers of the AI chat blocks ──────────────────────────
import type { IconComponent } from "../../types.js";

/** What a tool call is doing. The AI SDK part states (`input-streaming`…) are accepted too and map onto these. */
export type ToolState =
	| "pending"
	| "running"
	| "awaiting_approval"
	| "done"
	| "error"
	/** Cut by the person (the Stop button): not a failure. */
	| "cancelled";

export type ToolPartState =
	| ToolState
	| "input-streaming"
	| "input-available"
	| "approval-requested"
	| "output-available"
	| "output-error";

export interface ToolPart {
	/** Technical name of the tool, for example `sessions_connect_whatsapp`. */
	name: string;
	state: ToolPartState;
	input?: unknown;
	output?: unknown;
	/** Message of a failed call (`output-error`). */
	errorText?: string;
	/** How long the call took, in milliseconds. */
	durationMs?: number;
}

const TOOL_STATE: Record<ToolPartState, ToolState> = {
	pending: "pending",
	running: "running",
	awaiting_approval: "awaiting_approval",
	done: "done",
	error: "error",
	"input-streaming": "pending",
	"input-available": "pending",
	"approval-requested": "awaiting_approval",
	"output-available": "done",
	"output-error": "error",
	cancelled: "cancelled",
};

export function toolState(state: ToolPartState): ToolState {
	return TOOL_STATE[state];
}

/** How much a tool call changes the world; drives the colour and icon of `RiskBadge`. */
export type ToolRisk = "read" | "write" | "send" | "delete";

export interface ChatSource {
	title: string;
	url?: string;
}

export interface PromptSuggestion {
	/** Text on the chip. */
	label: string;
	/** What is sent when the chip is picked. */
	prompt: string;
	icon?: IconComponent;
}

export interface ChatThread {
	id: string;
	title: string;
	/** A second line on the row, for example the last message. "Responding" replaces it while the thread answers. */
	preview?: string;
	/** Last activity: groups the thread under Today, Yesterday or Earlier. */
	updatedAt?: Date | string | number;
}

export type { Reaction } from "./reaction.js";

export type StreamStatus = "ready" | "submitted" | "streaming" | "error";

export type ChatErrorCode = "run_in_progress" | "rate_limited" | "network" | "timeout" | "unknown";

export type Feedback = "up" | "down";

/** The result a denied tool call hands back to the model. */
export interface ToolDenied {
	denied: true;
}

/** `url` when it is an http(s) or relative link, `undefined` for anything else (`javascript:`, `data:`…). */
export function safeHref(url: string | null | undefined): string | undefined {
	const s = url?.trim();
	if (!s) return undefined;
	try {
		const { protocol } = new URL(s, "https://base.invalid");
		return protocol === "http:" || protocol === "https:" ? s : undefined;
	} catch {
		return undefined;
	}
}

/** The host of an absolute http(s) link, without `www.`. */
export function hostOf(url: string | null | undefined): string | undefined {
	const href = safeHref(url);
	if (!href || !/^(https?:)?\/\//i.test(href)) return undefined;
	try {
		return new URL(href, "https://base.invalid").hostname.replace(/^www\./, "");
	} catch {
		return undefined;
	}
}

/**
 * Drops the failed answer, keeping everything up to and including the last user message, so a retry
 * resends that question without adding it a second time.
 */
export function trimFailedTurn<T extends { role: string }>(messages: readonly T[]): T[] {
	let last = messages.length - 1;
	while (last >= 0 && messages[last]?.role !== "user") last--;
	return last < 0 ? [...messages] : messages.slice(0, last + 1);
}

/**
 * What "Try again" resends. Drops the failed answer `failedId` and everything after it, keeps the question
 * it answered once, and, when `text` is given, collapses a question that an earlier retry already repeated.
 * `question` is the message to resend (`regenerate`, or `sendMessage` with its text) without adding it again.
 */
export function retryTurn<T extends { id: string; role: string }>(
	messages: readonly T[],
	failedId: string,
	text?: (message: T) => string
): { messages: T[]; question: T | undefined } {
	const at = messages.findIndex((m) => m.id === failedId);
	const kept = trimFailedTurn(at < 0 ? messages : messages.slice(0, at));
	while (text && kept.length > 1) {
		const last = kept[kept.length - 1] as T;
		const before = kept[kept.length - 2] as T;
		if (last.role !== "user" || before.role !== "user" || text(last) !== text(before)) break;
		kept.splice(kept.length - 2, 1);
	}
	const question =
		kept.length > 0 && kept[kept.length - 1]?.role === "user" ? kept[kept.length - 1] : undefined;
	return { messages: kept, question };
}
