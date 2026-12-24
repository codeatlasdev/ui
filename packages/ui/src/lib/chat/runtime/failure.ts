// Why a run failed, and whether to try again by itself.
import { closeCalls, failureFrom } from "../reducer.js";
import type { ChatFailure, RunRecord } from "../types.js";
import { plain, type Runtime, type Thread } from "./context.js";

export function fail(run: RunRecord, failure: ChatFailure) {
	run.status = "failed";
	run.error = failure;
}

export function failureOf(error: unknown): ChatFailure {
	// Our own transport and `HttpAgent` both put the HTTP status on the error.
	const http = error as { status?: unknown; retryAfter?: number; message: string } | undefined;
	if (typeof http?.status === "number") {
		const { status } = http;
		const after = http.retryAfter && Date.now() + Math.min(http.retryAfter, 120) * 1000;
		if (status === 409) return { code: "run_in_progress", status, retryAt: after };
		if (status !== 429) return { ...failureFrom("unknown", http.message), status };
		return { code: "rate_limited", status, retryAt: after ?? Date.now() + 20_000 };
	}
	if (error instanceof TypeError) return { code: "network" };
	return { code: "unknown", message: error instanceof Error ? error.message : String(error) };
}

/** A limit is waited out once; a busy thread up to three times. */
const RETRIES: Partial<Record<ChatFailure["code"], number>> = {
	rate_limited: 1,
	run_in_progress: 3,
};

export function failed(rt: Runtime, t: Thread, run: RunRecord, retry: () => void) {
	closeCalls(t.messages, "interrupted");
	const failure = run.error as ChatFailure;
	const done = rt.autoRetried.get(run.questionId) ?? 0;
	if (done < (RETRIES[failure.code] ?? 0)) {
		rt.autoRetried.set(run.questionId, done + 1);
		const fallback = failure.code === "rate_limited" ? 20_000 : 5_000 * (done + 1);
		failure.retryAt ??= Date.now() + fallback;
		const wait = Math.max(0, failure.retryAt - Date.now());
		rt.timers.set(t.id, setTimeout(retry, wait));
	} else delete failure.retryAt;
	rt.options.onerror?.(plain(failure));
}
