// What every part of the runtime shares. The reactive objects are made in `chat.svelte.ts`.
import type {
	AgentChatOptions,
	Artifact,
	ChatSnapshot,
	ChatTool,
	ChatThread,
	ContextItem,
	Decision,
	Interrupt,
	Message,
	RunRecord,
	ToolCall,
} from "../types.js";

export interface Queued {
	id: string;
	text: string;
	files: File[];
	context: ContextItem[];
}

export interface Thread {
	id: string;
	messages: Message[];
	state: unknown;
	runs: RunRecord[];
	interrupts: Interrupt[];
	queued: Queued[];
	decisions: Record<string, Decision>;
	versions: NonNullable<ChatSnapshot["versions"]>;
	ratings: NonNullable<ChatSnapshot["ratings"]>;
	undoable: NonNullable<ChatSnapshot["undoable"]>;
	busy: boolean;
	/** Files of a question not sent yet: kept until the upload worked. */
	files: Record<string, File[]>;
	uploading: number | null;
	loading: boolean;
	loaded: boolean;
	historyError: "load" | "save" | null;
	before?: string;
}

export interface Runtime {
	options: AgentChatOptions;
	tools: Map<string, ChatTool>;
	threads: Map<string, Thread>;
	controllers: Map<string, AbortController>;
	timers: Map<string, ReturnType<typeof setTimeout>>;
	/** Interrupts dropped by Stop: the next run of the thread cancels them. */
	dangling: Map<string, string[]>;
	/** Automatic retries per question. */
	autoRetried: Map<string, number>;
	dismissed: Set<string>;
	contexts: Set<() => ContextItem | ContextItem[] | null | undefined>;
	ui: {
		activeId: string;
		attached: ContextItem[];
		list: ChatThread[];
		artifact: Artifact | null;
	};
	/** Who the threads belong to: the person signed in (`person.ts`). */
	owner: string | undefined;
	/** The thread the app chose, until the person first changes. */
	first?: string;
	blank(id: string): Thread;
	contextItems(): ContextItem[];
}

let counter = 0;
export const newId = (): string =>
	globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${++counter}`;

/** A copy free of reactive proxies. Protocol data is JSON. */
export const plain = <T>(value: T): T =>
	value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);

export const lastRun = (t: Thread) => t.runs[t.runs.length - 1];

export const activeThread = (rt: Runtime) => rt.threads.get(rt.ui.activeId) as Thread;

export const callIn = (t: Thread, callId: string | undefined) =>
	t.messages.flatMap((m) => m.toolCalls ?? []).find((c) => c.id === callId);

export const toolOf = (rt: Runtime, call: ToolCall | undefined) =>
	rt.tools.get(call?.function.name ?? "");

export const snapshotOf = (t: Thread): ChatSnapshot =>
	plain({
		threadId: t.id,
		messages: t.messages,
		state: t.state,
		runs: t.runs,
		interrupts: t.interrupts,
		undoable: t.undoable,
		versions: t.versions,
		ratings: t.ratings,
	});
