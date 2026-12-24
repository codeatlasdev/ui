// ─── SvelteKit handleError helper ────────────────────────────────────────────
// Provides a typed handleError hook factory that enriches errors with
// code + id, logs unexpected ones and optionally reports to a callback.
//
// Usage in src/hooks.server.ts:
//
//   import { createErrorHandler } from '@codeatlasdev/ui/kit';
//   export const handleError = createErrorHandler();
//
//   // Localised fallback message (per request):
//   export const handleError = createErrorHandler({ locale: (e) => e.locals?.locale as string });
//
//   // With reporting:
//   export const handleError = createErrorHandler({
//     report: (error, event, original) => Sentry.captureException(original, { tags: { id: error.id } }),
//   });

import { getGroup, type Locale } from "../i18n/catalog.js";
import { kit } from "../i18n/groups/kit.js";

export interface CaError {
	message: string;
	code?: string;
	id?: string;
}

export interface ErrorEvent {
	url: URL;
	route: { id: string | null };
	/** Server events only: a client `NavigationEvent` has no request. */
	request?: { method: string };
	// oxlint-disable-next-line typescript/no-explicit-any -- SvelteKit's App.Locals is an interface: only an `any` index signature accepts it
	locals?: Record<string, any>;
}

export interface CreateErrorHandlerOptions {
	/**
	 * Called for every unexpected error (and, on SvelteKit 2, its own 4xx such as an unmatched route). Use to send to
	 * Sentry, LogRocket, etc. `error` is the sanitized object the user gets; `original` is what was thrown, stack and
	 * all: keep it on the server or in your tracker. It adds to the default log, it does not replace it.
	 */
	report?: (error: CaError, event: ErrorEvent, original: unknown) => void;

	/**
	 * Override the default "Internal Error" message shown to users.
	 * @default 'An unexpected error occurred.'
	 */
	defaultMessage?: string;

	/**
	 * Language of the built-in fallback message, or a function resolving it per request (e.g. from
	 * `event.locals`). The handler never reads global locale state: on the server that state would be
	 * shared by concurrent requests. Ignored when `defaultMessage` is set.
	 * @default 'en'
	 */
	locale?: Locale | ((event: ErrorEvent) => Locale | undefined);
}

/** What SvelteKit 2 passes to `handleError`: only unexpected errors (and its own 404), with their status. */
export interface ErrorInputKit2 {
	error: unknown;
	event: ErrorEvent;
	status: number;
}

/**
 * What SvelteKit 3 passes: every error, with its `kind` and no `status` (in dev `status` is a getter that warns).
 * `app` is the body given to `error()`, `framework` and `validation` carry SvelteKit's own safe message, `unknown`
 * is whatever the app's code threw.
 */
export type ErrorInputKit3 = { event: ErrorEvent } & (
	| { kind: "app"; error: unknown }
	| { kind: "framework" | "validation"; error: { status: number; message: string } }
	| { kind: "unknown"; error: unknown }
);

/**
 * Builds the SvelteKit `handleError` hook (SvelteKit 2 and 3): returns a sanitized `CaError` (`message`, `code`,
 * random `id`) and hides the real message of an unexpected error behind a localized fallback. Every unexpected error
 * (SvelteKit 2: status 500 or above; SvelteKit 3: kind `unknown`) is always written to `console.error` with that `id`,
 * the method and path, and the original error; `report` is called as well. 4xx errors are not logged. On SvelteKit 3
 * an `app` error (`error(404, …)`) returns nothing, so its body is kept, and only `unknown` errors are reported.
 */
export function createErrorHandler(options: CreateErrorHandlerOptions = {}) {
	const { report, defaultMessage, locale } = options;
	const fallbackFor = (event: ErrorEvent) =>
		defaultMessage ??
		getGroup(kit, (typeof locale === "function" ? locale(event) : locale) ?? "en").defaultError;
	const internal = (error: unknown, event: ErrorEvent): CaError => {
		const enriched = {
			message: fallbackFor(event),
			code: "INTERNAL_ERROR",
			id: crypto.randomUUID(),
		};
		// Path only: a query string can carry tokens.
		const method = event.request ? `${event.request.method} ` : "";
		console.error(`[error ${enriched.id}] ${method}${event.url.pathname}`, error);
		report?.(enriched, event, error);
		return enriched;
	};

	function handleError(input: ErrorInputKit3): CaError | undefined;
	function handleError(input: ErrorInputKit2): CaError;
	function handleError(input: ErrorInputKit2 | ErrorInputKit3): CaError | undefined {
		const { error, event } = input;
		// SvelteKit 3: decide on `kind` and never touch `status` (#2133).
		if ("kind" in input) {
			if (input.kind === "unknown") return internal(error, event);
			if (input.kind === "app") return undefined;
			return { message: input.error.message, code: "CLIENT_ERROR", id: crypto.randomUUID() };
		}
		if (input.status >= 500) return internal(error, event);
		const message =
			error instanceof Error
				? error.message
				: typeof error === "string"
					? error
					: fallbackFor(event);
		const enriched: CaError = { message, code: "CLIENT_ERROR", id: crypto.randomUUID() };
		report?.(enriched, event, error);
		return enriched;
	}
	return handleError;
}
