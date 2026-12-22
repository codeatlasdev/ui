/**
 * `@codeatlasdev/ui/testing/audit/runtime`, the runtime detector of the audit (#1851): what broke while the page loaded
 * and was judged, read from the page's own events. A component that throws during hydration can leave a page that
 * renders (a skeleton never removed) and passes every layout check; only this sees it. Attach {@link observeRuntime}
 * before `goto`, read `findings()` after the visit. `codeatlas-ui audit` attaches it to every visit; `defineAudit`
 * does with `runtime: runtime({ allow })`.
 */
import type { Finding } from "./detectors.js";

/** The ids its findings report under: one rule each in the registry. */
export const RUNTIME_DETECTORS = ["runtime-error", "failed-request"] as const;

/** The slices of Playwright's `ConsoleMessage`, `Request` and `Response` it reads. */
export interface RuntimeConsoleMessage {
	type(): string;
	text(): string;
	location(): { url: string; lineNumber: number; columnNumber: number };
}
export interface RuntimeRequest {
	url(): string;
	failure(): { errorText: string } | null;
}
export interface RuntimeResponse {
	url(): string;
	status(): number;
}

/** The slice of a Playwright `Page` it listens on. */
export interface RuntimePage {
	on(event: "console", handler: (message: RuntimeConsoleMessage) => void): unknown;
	on(event: "pageerror", handler: (error: Error) => void): unknown;
	on(event: "requestfailed", handler: (request: RuntimeRequest) => void): unknown;
	on(event: "response", handler: (response: RuntimeResponse) => void): unknown;
}

export interface RuntimeOptions {
	/** The app's origin. A request to another origin is not reported: a third party's failure is not the app's defect. */
	origin: string;
	/** A finding whose message (it holds the URL) contains one of these strings or matches one of these patterns is not reported. */
	allow?: readonly (string | RegExp)[];
}

export interface RuntimeObserver {
	/** What was seen since `observeRuntime`, each distinct message once, with how many times it happened. */
	findings(): Finding[];
}

/** A request the page itself gave up (a navigation away, an aborted fetch): not a failure. Chromium, Firefox, WebKit. */
const ABORTED = /ERR_ABORTED|NS_BINDING_ABORTED|^cancelled$/i;
/** Chromium logs every failed resource to the console too; the `response` listener reports the app's with their URL. */
const RESOURCE_LOG = /^Failed to load resource\b/;
const MAX_TEXT = 300;

const clip = (s: string) => {
	const line = s.split("\n")[0].trim();
	return line.length > MAX_TEXT ? `${line.slice(0, MAX_TEXT - 1)}…` : line;
};

/** The first frame of a stack: `at fn (url:1:2)` (V8) or `fn@url:1:2` (Firefox, WebKit). */
function firstFrame(error: Error): string | undefined {
	return error.stack
		?.split("\n")
		.slice(1)
		.map((l) => l.trim())
		.find((l) => /^at |@.*:\d+/.test(l))
		?.replace(/^at /, "");
}

// A framework that caught its own hydration error logs it: the markup is there and nothing in it answers (#2281).
const DEAD = /(?:error|fail\w*)[^\n]*\bhydrat|\bhydrat\w*[^\n]*\bfail/i;

function sameOrigin(url: string, origin: string): boolean {
	try {
		return new URL(url).origin === origin;
	} catch {
		return false;
	}
}

/** What `defineAudit({ runtime })` takes: started on every visit before `goto`, with the app's origin. */
export type RuntimeHook = (page: RuntimePage, origin: string) => RuntimeObserver;

/** The runtime detector for `defineAudit({ runtime: runtime({ allow: ["[vite]"] }) })`. */
export const runtime =
	(o: Pick<RuntimeOptions, "allow"> = {}): RuntimeHook =>
	(page, origin) =>
		observeRuntime(page, { ...o, origin });

/** Starts listening. Call it before `goto`, or an error thrown while the page hydrates is missed. */
export function observeRuntime(page: RuntimePage, o: RuntimeOptions): RuntimeObserver {
	const seen = new Map<string, Finding & { count: number }>();
	const allowed = (message: string) =>
		(o.allow ?? []).some((a) => (typeof a === "string" ? message.includes(a) : a.test(message)));
	const add = (detector: string, severity: Finding["severity"], message: string) => {
		if (allowed(message)) return;
		const key = `${detector}\n${message}`;
		const prev = seen.get(key);
		if (prev) prev.count++;
		else seen.set(key, { detector, severity, message, count: 1 });
	};

	page.on("pageerror", (error) => {
		const frame = firstFrame(error);
		add(
			"runtime-error",
			"error",
			`uncaught ${error.name || "Error"}: ${clip(error.message)}${frame ? ` at ${frame}` : ""}`
		);
	});
	page.on("console", (m) => {
		const type = m.type();
		if ((type !== "error" && type !== "warning") || RESOURCE_LOG.test(m.text())) return;
		const { url, lineNumber } = m.location();
		const at = url ? ` at ${url}:${lineNumber + 1}` : "";
		add(
			"runtime-error",
			type === "error" && DEAD.test(m.text()) ? "error" : "warn",
			`console.${type === "error" ? "error" : "warn"}: ${clip(m.text())}${at}`
		);
	});
	page.on("response", (r) => {
		const status = r.status();
		if (status >= 400 && sameOrigin(r.url(), o.origin))
			add("failed-request", status >= 500 ? "error" : "warn", `HTTP ${status} ${r.url()}`);
	});
	page.on("requestfailed", (r) => {
		const reason = r.failure()?.errorText ?? "failed";
		if (!ABORTED.test(reason) && sameOrigin(r.url(), o.origin))
			add("failed-request", "warn", `${reason} ${r.url()}`);
	});

	return {
		findings: () =>
			[...seen.values()].map(({ count, ...f }) =>
				count > 1 ? { ...f, message: `${f.message} (${count} times)` } : f
			),
	};
}
