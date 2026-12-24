// Tools, approvals and their views.
import type { Component } from "svelte";
import type { ToolRisk } from "../components/Chat/chat.js";
import type { ToolState, TurnSourceItem } from "./turn-types.js";
import type { Interrupt } from "./wire-types.js";

export interface ApprovalRequest<I = unknown> {
	summary: string;
	risk?: ToolRisk;
	changes?: { label: string; before?: string; after: string }[];
	editable?: readonly (keyof I & string)[];
	/** How an argument reads: its label, and the currency that makes it money. Default: the schema `title`. */
	fields?: Partial<Record<keyof I & string, { label?: string; currency?: string }>>;
	/** Epoch ms. */
	expiresAt?: number;
}

export interface Decision {
	approved: boolean;
	/** The edited arguments. */
	input?: unknown;
}

export type PendingDecision = {
	id: string;
	toolCallId?: string;
	request: ApprovalRequest<any>;
	input: unknown;
	expired: boolean;
	/** The answer already given, while others of the same run are still open. */
	decision?: Decision;
} & ({ source: "tool" } | { source: "interrupt"; interrupt: Interrupt });

export interface StandardSchema<T = unknown> {
	readonly "~standard": {
		readonly types?: { readonly input: unknown; readonly output: T };
		validate(value: unknown): unknown;
		readonly jsonSchema?: {
			input(options: { target: "draft-2020-12" }): Record<string, unknown>;
		};
	};
}

export interface Artifact {
	id?: string;
	title: string;
	component: Component<any>;
	/** A function is read again when what it reads changes. */
	props?: Record<string, unknown> | (() => Record<string, unknown>);
	actions?: { label: string; onclick: () => void }[];
}

export interface ToolViewProps<I = unknown, O = unknown> {
	/** Partial while the arguments stream. Untrusted: it comes from the model. */
	input: Partial<I>;
	output: O | undefined;
	state: ToolState;
	errorText?: string;
	toolCallId: string;
	/** Opens a large result beside the chat. */
	open: (artifact: Artifact) => void;
}

export interface ChatTool<I = any, O = any> {
	name: string;
	description?: string;
	/** A Standard Schema that exports JSON Schema (zod 4), or a plain JSON Schema. */
	inputSchema?: StandardSchema<I> | Record<string, unknown>;
	/** Omit for a server tool that only needs a view or a label. */
	execute?(input: I, context: { signal: AbortSignal; toolCallId: string }): O | Promise<O>;
	approval?: boolean | ((input: I) => ApprovalRequest<I> | false);
	/** Registered, not a closure in the result: it still works after a reload. */
	undo?(input: I, output: O): void | Promise<void>;
	/** How long Undo is offered, ms. @default 10000 */
	undoFor?: number;
	view?: Component<ToolViewProps<any, any>>;
	/** What approving would change, computed before the yes (on your server, say) and again after each edit. */
	preview?(
		input: I,
		context: { signal: AbortSignal }
	): ApprovalRequest["changes"] | Promise<ApprovalRequest["changes"]>;
	/** What this call read, for `[#key]` markers and the list under the answer. */
	sources?(output: O, input: I): TurnSourceItem[];
	label?: string | { running: string; done: string };
	/** @default 30000. 0 never times out. */
	timeoutMs?: number;
	/** Not shown in the trace. */
	hidden?: boolean;
}
