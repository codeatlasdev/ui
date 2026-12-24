// Public types of `@codeatlasdev/ui/chat`.
import type { Feedback } from "../components/Chat/chat.js";
import type { AgentChatOptions, ChatSnapshot, ChatThread, ContextItem } from "./option-types.js";
import type { Artifact, Decision, PendingDecision } from "./tool-types.js";
import type { ChatFailure, ChatTurn } from "./turn-types.js";
import type { Message } from "./wire-types.js";

export type * from "./option-types.js";
export type * from "./tool-types.js";
export type * from "./turn-types.js";
export type * from "./wire-types.js";

export type ChatStatus = "ready" | "submitted" | "streaming" | "waiting" | "error";

export type SendInput = string | { text: string; files?: File[]; context?: ContextItem[] };

export interface AgentChatController {
	readonly turns: ChatTurn[];
	readonly messages: readonly Message[];
	readonly status: ChatStatus;
	readonly error: ChatFailure | null;
	readonly pending: PendingDecision[];
	readonly queued: { id: string; text: string }[];
	readonly state: any;
	readonly threadId: string;
	/** Conversations of `history`, newest first. */
	readonly threads: ChatThread[];
	/** The thread that is answering, when one is. */
	readonly running: string | undefined;
	/** The open thread is being read from `history`. */
	readonly loading: boolean;
	/** `history` failed: the chat keeps working, unsaved or without the older messages. */
	readonly historyError: "load" | "save" | null;
	readonly hasEarlier: boolean;
	/** Page context and attached items that go with the next message. */
	readonly contextItems: ContextItem[];
	readonly artifact: Artifact | null;
	readonly options: AgentChatOptions;
	/** `false`: nothing was taken (empty, or the same text already running or queued). */
	send(input: SendInput): boolean;
	stop(): void;
	retry(): void;
	/** Answers again, keeping the previous answer as a version. */
	regenerate(turnId?: string): void;
	edit(turnId: string, text: string): void;
	setVersion(turnId: string, version: number): void;
	canRegenerate(turnId: string): boolean;
	/** `false`: refused (expired, invalid input, already answered). */
	decide(id: string, decision: Decision): boolean;
	canUndo(toolCallId: string): number | undefined;
	undo(toolCallId: string): Promise<void>;
	unqueue(id: string): void;
	/** Sends a waiting message now (after Stop or a failure). */
	sendQueued(id: string): void;
	/** 0 to 1 while files of the newest message are uploading. */
	readonly uploading: number | null;
	setState(next: unknown): void;
	rate(turnId: string, value: Feedback | null, reason?: string): void;
	/** Asks in a new thread without leaving the open one. Returns its id, for `turnsOf`. */
	ask(input: SendInput): string;
	turnsOf(threadId: string): ChatTurn[];
	stopThread(threadId: string): void;
	newThread(): void;
	openThread(threadId: string): Promise<void>;
	loadEarlier(): Promise<void>;
	renameThread(threadId: string, title: string): Promise<void>;
	removeThread(threadId: string): Promise<void>;
	/** Registers page context until the returned function runs (or the component is destroyed). */
	useContext(get: () => ContextItem | ContextItem[] | null | undefined): () => void;
	attach(item: ContextItem): void;
	detach(id: string): void;
	openArtifact(artifact: Artifact): void;
	closeArtifact(): void;
	snapshot(): ChatSnapshot;
	restore(snapshot: ChatSnapshot): void;
	destroy(): void;
}
