// ─── approval gate: hold a tool call until the user answers ──────────────────
import type { ToolDenied } from "./chat.js";

/** What an approved call resolves with. */
export interface ToolApproved {
	approved: true;
}

export interface ApprovalGate {
	/** Resolves with `{ approved: true }` or `{ denied: true }` once `approve` or `deny` runs for `callId`, even if that ran first. */
	wait(callId: string): Promise<ToolApproved | ToolDenied>;
	/**
	 * Holds `execute` back until the call is approved: resolves with its result, or with `{ denied: true }`
	 * (and never calls it) when the user denies. Hand the result to the model as the tool result.
	 */
	run<R>(callId: string, execute: () => R | Promise<R>): Promise<R | ToolDenied>;
	approve(callId: string): void;
	deny(callId: string): void;
	/**
	 * Refuses `approve` for `callId` (a proposal that expired) until the returned function runs; `deny`
	 * still answers. An `ApprovalCard` with `approveDisabled` holds its own call.
	 */
	hold?(callId: string): () => void;
	/** Calls that wait for an answer now. */
	readonly pending: readonly string[];
}

/**
 * One gate per chat. A tool with consequences calls `gate.run(callId, execute)`; the `ApprovalCard` of
 * that call (`gate` and `callId` props) answers it. The first answer wins; later ones are ignored.
 */
export function createApprovalGate(): ApprovalGate {
	type Answer = ToolApproved | ToolDenied;
	const waiting = new Map<string, (answer: Answer) => void>();
	const answered = new Map<string, Answer>();
	/** How many holds each call has. */
	const held = new Map<string, number>();

	const answer = (callId: string, result: Answer) => {
		if (answered.has(callId)) return;
		answered.set(callId, result);
		waiting.get(callId)?.(result);
		waiting.delete(callId);
	};

	const wait = (callId: string): Promise<Answer> => {
		const early = answered.get(callId);
		if (early) return Promise.resolve(early);
		return new Promise((resolve) => waiting.set(callId, resolve));
	};

	return {
		wait,
		async run(callId, execute) {
			const result = await wait(callId);
			return "denied" in result ? result : execute();
		},
		approve(callId) {
			if (!held.get(callId)) answer(callId, { approved: true });
		},
		hold(callId) {
			held.set(callId, (held.get(callId) ?? 0) + 1);
			let done = false;
			return () => {
				if (done) return;
				done = true;
				held.set(callId, (held.get(callId) as number) - 1);
			};
		},
		deny: (callId) => answer(callId, { denied: true }),
		get pending() {
			return [...waiting.keys()];
		},
	};
}
