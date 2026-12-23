// What a failed load means to the person reading the screen: which words, and whether a retry can help.

export type ErrorKind =
	| "unauthorized"
	| "forbidden"
	| "missing"
	| "rejected"
	| "server"
	| "offline"
	| "network"
	| "unknown";

const BY_STATUS: Record<number, ErrorKind> = {
	401: "unauthorized",
	403: "forbidden",
	404: "missing",
};

export function describeError(error: unknown): {
	kind: ErrorKind;
	retryable: boolean;
	/** `error.userMessage`: a sentence the app wrote for the user. `error.message` is never shown. */
	sentence: string | undefined;
} {
	const e = (typeof error === "object" && error !== null ? error : {}) as {
		status?: unknown;
		userMessage?: unknown;
	};
	let kind: ErrorKind;
	if (typeof e.status === "number")
		kind = BY_STATUS[e.status] ?? (e.status >= 500 ? "server" : "rejected");
	else if (typeof navigator !== "undefined" && navigator.onLine === false) kind = "offline";
	// `fetch` rejects with a TypeError when no answer came back.
	else kind = error instanceof TypeError ? "network" : "unknown";
	return {
		kind,
		retryable: !["unauthorized", "forbidden", "missing", "rejected"].includes(kind),
		sentence: typeof e.userMessage === "string" && e.userMessage ? e.userMessage : undefined,
	};
}
