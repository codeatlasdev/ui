// ─── SvelteKit handleError helper ────────────────────────────────────────────
// Provides a typed handleError hook factory that enriches errors with
// optional code + id, and optionally reports to a callback.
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
//     report: (error, event) => console.error(error, event.url.pathname),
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
	// oxlint-disable-next-line typescript/no-explicit-any -- SvelteKit's App.Locals is an interface: only an `any` index signature accepts it
	locals?: Record<string, any>;
}

export interface CreateErrorHandlerOptions {
	/**
	 * Called for every unexpected error. Use to send to Sentry, LogRocket, etc.
	 * The error has already been sanitized — stack traces are not included.
	 */
	report?: (error: CaError, event: ErrorEvent) => void;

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
 * random `id`), hides the real message of an unexpected error behind a localized fallback, and calls `report` with
 * the sanitized error. On SvelteKit 3 an `app` error (`error(404, …)`) returns nothing, so its body is kept, and
 * only `unknown` errors are reported.
 */
export function createErrorHandler(options: CreateErrorHandlerOptions = {}) {
	const { report, defaultMessage, locale } = options;
	const fallbackFor = (event: ErrorEvent) =>
		defaultMessage ??
		getGroup(kit, (typeof locale === "function" ? locale(event) : locale) ?? "en").defaultError;
	const internal = (event: ErrorEvent): CaError => {
		const enriched = {
			message: fallbackFor(event),
			code: "INTERNAL_ERROR",
			id: crypto.randomUUID(),
		};
		report?.(enriched, event);
		return enriched;
	};

	function handleError(input: ErrorInputKit3): CaError | undefined;
	function handleError(input: ErrorInputKit2): CaError;
	function handleError(input: ErrorInputKit2 | ErrorInputKit3): CaError | undefined {
		const { error, event } = input;
		// SvelteKit 3: decide on `kind` and never touch `status` (#2133).
		if ("kind" in input) {
			if (input.kind === "unknown") return internal(event);
			if (input.kind === "app") return undefined;
			return { message: input.error.message, code: "CLIENT_ERROR", id: crypto.randomUUID() };
		}
		if (input.status >= 500) return internal(event);
		const message =
			error instanceof Error
				? error.message
				: typeof error === "string"
					? error
					: fallbackFor(event);
		const enriched: CaError = { message, code: "CLIENT_ERROR", id: crypto.randomUUID() };
		report?.(enriched, event);
		return enriched;
	}
	return handleError;
}
