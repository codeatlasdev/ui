// What `createAgentChat` takes, and what history keeps.
import type { Component } from "svelte";
import type { Feedback } from "../components/Chat/chat.js";
import type { ChatTool, Decision, StandardSchema } from "./tool-types.js";
import type { ChatFailure, ChatTurn, RunRecord } from "./turn-types.js";
import type { ChatAgent, Context, Interrupt, Message } from "./wire-types.js";

export interface ChatSnapshot {
	threadId: string;
	messages: Message[];
	state: unknown;
	runs: RunRecord[];
	interrupts: Interrupt[];
	/** Calls that can still be undone; the functions come from the registered tools. */
	undoable?: { toolCallId: string; until: number }[];
	/** Earlier answers and questions, by the id of the message before them. */
	versions?: Record<string, { list: Message[][]; current: number }>;
	ratings?: Record<string, Feedback>;
}

export interface ChatThread {
	id: string;
	title: string;
	preview?: string;
	updatedAt?: Date | string | number;
}

export interface ChatHistory {
	list(query?: string): Promise<ChatThread[]>;
	/** An unknown id resolves `null`: an empty conversation, not an error. */
	load(
		threadId: string,
		page: { before?: string; signal: AbortSignal }
	): Promise<(Partial<ChatSnapshot> & { before?: string }) | null>;
	save?(snapshot: ChatSnapshot): Promise<void>;
	rename?(threadId: string, title: string): Promise<void>;
	remove?(threadId: string): Promise<void>;
	feedback?(messageId: string, value: Feedback | null, reason?: string): Promise<void>;
}

/** Something on screen the question is about, shown as a removable chip. */
export interface ContextItem {
	id: string;
	label: string;
	value: string;
}

export interface AttachmentOptions {
	/** `accept` of a file input: `image/*,.pdf`. */
	accept?: string;
	maxFiles?: number;
	maxSize?: number;
	/** Longest side of an image before it is sent. @default 1600 */
	maxImageSide?: number;
	/** Without it files travel as base64 `data` sources. */
	upload?: (
		file: File,
		options: { signal: AbortSignal }
	) => Promise<{ url: string; mimeType?: string }>;
}

export interface AgentChatOptions {
	agent: string | URL | ChatAgent;
	/** Read on every run. Only for a URL `agent`. */
	headers?: () => Record<string, string> | Promise<Record<string, string>>;
	fetch?: (url: string, init: RequestInit) => Promise<Response>;
	threadId?: string;
	initialState?: unknown;
	/** A state from the agent that this rejects is not applied, and `onerror` hears it. */
	stateSchema?: StandardSchema;
	tools?: readonly ChatTool<any, any>[];
	activities?: Record<string, Component<{ content: Record<string, unknown> }>>;
	history?: ChatHistory;
	attachments?: AttachmentOptions;
	context?: () => readonly Context[];
	forwardedProps?: () => unknown;
	/** What an interrupt is resumed with. @default `{ approved, input }` */
	resumePayload?: (decision: Decision, interrupt: Interrupt) => unknown;
	/** Automatic rounds of frontend tools per question. @default 8 */
	maxToolRounds?: number;
	onfinish?: (turn: ChatTurn) => void;
	onerror?: (failure: ChatFailure) => void;
	/** `CUSTOM` events. */
	oncustom?: (name: string, value: unknown, threadId: string) => void;
}
