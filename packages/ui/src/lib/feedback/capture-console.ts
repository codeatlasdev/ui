// ─── The console half of a capture: what the page logs and what it throws ──────────────────────
import type { ConsoleLine } from "./capture.js";
import { redactPii } from "./redact.js";
import type { Ring } from "./ring.js";

export interface ConsoleSource {
	console: Console;
	addEventListener?: EventTarget["addEventListener"];
	removeEventListener?: EventTarget["removeEventListener"];
}

const LEVELS = ["log", "info", "warn", "error", "debug"] as const;

/** A stack that does not repeat the message (Safari, Firefox) keeps it in front. */
function errorText(e: Error): string {
	if (!e.stack) return e.message;
	return e.stack.includes(e.message) ? e.stack : `${e.name}: ${e.message}\n${e.stack}`;
}

function text(args: unknown[]): string {
	return redactPii(
		args
			.map((a) => {
				if (typeof a === "string") return a;
				if (a instanceof Error) return errorText(a);
				try {
					return JSON.stringify(a) ?? String(a);
				} catch {
					return "[unserializable]";
				}
			})
			.join(" ")
	);
}

/** Records into `ring` until the returned function is called. An `Error` both thrown and logged is kept once. */
export function captureConsole(source: ConsoleSource, ring: Ring<ConsoleLine>): () => void {
	const logged = new WeakSet<Error>();
	const thrown = new WeakSet<Error>();
	const push = (level: ConsoleLine["level"], line: string) =>
		ring.push({ level, text: line, at: Date.now() });
	const undo: (() => void)[] = [];

	for (const level of LEVELS) {
		const original = source.console[level];
		source.console[level] = (...args: unknown[]) => {
			const errors = level === "error" ? args.filter((a) => a instanceof Error) : [];
			if (!errors.some((e) => thrown.has(e))) push(level, text(args));
			for (const e of errors) logged.add(e);
			original.apply(source.console, args);
		};
		undo.push(() => {
			source.console[level] = original;
		});
	}

	const uncaught = (prefix: string, value: unknown) => {
		if (value instanceof Error) {
			if (logged.has(value) || thrown.has(value)) return;
			thrown.add(value);
		}
		push("error", `${prefix} ${text([value])}`);
	};
	const listeners = {
		// A cross-origin script gives no `error`, only the message.
		error: (e: Event) => {
			const { error, message } = e as ErrorEvent;
			uncaught("Uncaught", error ?? message);
		},
		unhandledrejection: (e: Event) =>
			uncaught("Unhandled rejection:", (e as PromiseRejectionEvent).reason),
	};
	for (const [type, listener] of Object.entries(listeners)) {
		source.addEventListener?.(type, listener);
		undo.push(() => source.removeEventListener?.(type, listener));
	}

	return () => {
		for (const u of undo) u();
	};
}
