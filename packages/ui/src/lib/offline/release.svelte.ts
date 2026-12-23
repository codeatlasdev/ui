// ─── Release watcher: a new version is out, reload safely, recover from a missing chunk ──────────

import { claimChunkReload, isChunkLoadError } from "./chunk-error.js";
import { SKIP_WAITING } from "./worker.js";

export { claimChunkReload, isChunkLoadError };

const DIRTY_ATTR = "data-ca-dirty";
const edited = new Set<Element>();
let tracking = false;

const isControl = (el: EventTarget | null): el is HTMLElement =>
	el instanceof HTMLElement &&
	(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);

/** Starts the one document listener that remembers which forms the user has edited. */
function trackEdits() {
	if (tracking || typeof document === "undefined") return;
	tracking = true;
	const mark = (e: Event) => {
		if (isControl(e.target)) edited.add(e.target.closest("form") ?? e.target);
	};
	document.addEventListener("input", mark, true);
	document.addEventListener("change", mark, true);
	// A submitted or reset form holds nothing the user would lose.
	const clear = (e: Event) => void edited.delete(e.target as Element);
	document.addEventListener("submit", clear, true);
	document.addEventListener("reset", clear, true);
}

/**
 * Whether the user has typed into a form (or other field) on this page and not submitted it, or an element
 * carries `data-ca-dirty` (set it from your own state for a form the browser cannot see, such as a rich text
 * editor). A reload while this is true loses their work.
 */
export function isFormDirty(): boolean {
	if (typeof document === "undefined") return false;
	// Edits are only seen from the first call on: call it (or start `releaseWatch`) before the user types.
	trackEdits();
	for (const el of edited) if (!el.isConnected) edited.delete(el);
	return (
		edited.size > 0 ||
		document.querySelector(`[${DIRTY_ATTR}]:not([${DIRTY_ATTR}="false"])`) !== null
	);
}

/** Forgets every edit tracked so far (tests, or after your own save that bypasses `submit`). */
export function clearFormDirty(): void {
	edited.clear();
}

export interface ChunkRecoveryOptions {
	/** Reloads the page. @default `location.reload()` */
	reload?: () => void;
	/** The user has unsaved edits, so the page was not reloaded; show them a notice instead (`releaseWatch` sets `ready`). */
	onBlocked?: () => void;
	/** Where the one-reload claim lives. @default sessionStorage */
	storage?: Pick<Storage, "getItem" | "setItem">;
	/** How long a claim holds: an older one is free, so a tab open across two deploys recovers twice. @default the whole session */
	claimWindowMs?: number;
}

/**
 * Reloads the page once when a chunk fails to load (a tab that opened before a deploy asks for a file the new
 * build no longer has). The first chunk error of the session (or `claimWindowMs`) reloads; a second does not,
 * and surfaces as the error it is. With unsaved edits it reloads nothing and calls `onBlocked`. Listens to Vite's
 * `vite:preloadError`, rejected dynamic imports and script errors. Returns the function that stops it.
 */
export function recoverFromChunkErrors(options: ChunkRecoveryOptions = {}): () => void {
	if (typeof window === "undefined") return () => {};
	trackEdits();
	const reload = options.reload ?? (() => location.reload());
	/** `true` when the error was ours to handle and the page is being reloaded or the user warned. */
	const handle = (error: unknown): boolean => {
		if (!isChunkLoadError(error)) return false;
		if (isFormDirty()) {
			options.onBlocked?.();
			return true;
		}
		if (!claimChunkReload(options.storage, options.claimWindowMs)) return false;
		reload();
		return true;
	};
	const onPreload = (e: Event) => {
		if (handle((e as Event & { payload?: unknown }).payload)) e.preventDefault();
	};
	const onRejection = (e: PromiseRejectionEvent) => void handle(e.reason);
	const onError = (e: ErrorEvent) => void handle(e.error ?? e.message);
	addEventListener("vite:preloadError", onPreload);
	addEventListener("unhandledrejection", onRejection);
	addEventListener("error", onError);
	return () => {
		removeEventListener("vite:preloadError", onPreload);
		removeEventListener("unhandledrejection", onRejection);
		removeEventListener("error", onError);
	};
}

export interface ReleaseWatchOptions {
	/** Minutes between checks while the tab stays open; it also checks on start, when the tab becomes visible and when the network returns. @default 30 */
	intervalMinutes?: number;
	/**
	 * Asks your server, with or without a service worker: resolves `true` when a newer build is out (a version
	 * file, or SvelteKit's `updated.check()`), `"required"` when the running build is too old to keep using.
	 */
	poll?: () => boolean | "required" | Promise<boolean | "required">;
	/** How long a required update is only offered before `required` turns on and `UpdateNotice` blocks. @default 30_000 */
	graceMs?: number;
	/** Reload the page once on a chunk error (see `recoverFromChunkErrors`). @default true */
	recoverChunks?: boolean;
	/** See `ChunkRecoveryOptions.claimWindowMs`. */
	claimWindowMs?: number;
	/** The registration to watch. @default the one `navigator.serviceWorker.getRegistration()` returns */
	registration?: ServiceWorkerRegistration;
	/** Reloads the page. @default `location.reload()` */
	reload?: () => void;
}

export interface ReleaseWatch {
	/** A newer version is waiting: show `UpdateNotice`. */
	readonly ready: boolean;
	/** The running build is too old and the grace period is over: `UpdateNotice` shows a dialog that cannot be dismissed. */
	readonly required: boolean;
	/** The user has unsaved edits: reloading would lose them. */
	readonly dirty: boolean;
	/** Asks the browser for a newer worker now. */
	check(): Promise<void>;
	/**
	 * Takes the new version: tells the waiting worker to activate and reloads once it controls the page. With
	 * unsaved edits it does nothing and resolves `"blocked"` until `force` is true.
	 */
	apply(options?: { force?: boolean }): Promise<"reloading" | "blocked">;
	/** Stops every listener and timer. */
	stop(): void;
}

/**
 * Watches for a new release. It asks the service worker for an update on start, each time the tab becomes
 * visible, when the network returns and every `intervalMinutes`; a worker that finishes installing while the
 * old one still controls the page sets `ready`. `apply()` then swaps and reloads, but never over a dirty form
 * unless you force it. Call it once, at the app root (browser only; on the server it is inert).
 */
export function releaseWatch(options: ReleaseWatchOptions = {}): ReleaseWatch {
	let ready = $state(false);
	let required = $state(false);
	let grace: ReturnType<typeof setTimeout> | undefined;
	const inert = typeof window === "undefined" || typeof navigator === "undefined";
	if (inert) {
		return {
			ready: false,
			required: false,
			dirty: false,
			check: async () => {},
			apply: async () => "blocked",
			stop() {},
		};
	}
	const reload = options.reload ?? (() => location.reload());
	const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
	let watching: ServiceWorkerRegistration | undefined;
	trackEdits();

	function watch(reg: ServiceWorkerRegistration) {
		if (watching === reg) return;
		watching = reg;
		if (reg.waiting && sw?.controller) ready = true;
		reg.addEventListener("updatefound", () => {
			const worker = reg.installing;
			worker?.addEventListener("statechange", () => {
				// `controller` is null on the very first install: nothing to replace, nothing to announce.
				if (worker.state === "installed" && sw?.controller) ready = true;
			});
		});
	}

	const registration = async () => options.registration ?? (await sw?.getRegistration());

	async function check() {
		try {
			const reg = await registration();
			if (reg) {
				watch(reg);
				await reg.update();
				if (reg.waiting && sw?.controller) ready = true;
			}
			const answer = await options.poll?.();
			if (answer) ready = true;
			if (answer === "required")
				grace ??= setTimeout(() => (required = true), options.graceMs ?? 30_000);
		} catch {
			// Offline or the worker script is unreachable: the next wake asks again.
		}
	}

	async function apply({ force = false }: { force?: boolean } = {}) {
		if (!force && isFormDirty()) return "blocked" as const;
		const waiting = (await registration())?.waiting;
		if (waiting && sw) {
			sw.addEventListener("controllerchange", reload, { once: true });
			waiting.postMessage({ type: SKIP_WAITING });
		} else reload();
		return "reloading" as const;
	}

	const onWake = () => {
		if (document.visibilityState === "visible") void check();
	};
	const onOnline = () => void check();
	document.addEventListener("visibilitychange", onWake);
	addEventListener("online", onOnline);
	const timer = setInterval(() => void check(), (options.intervalMinutes ?? 30) * 60_000);
	const stopChunks =
		options.recoverChunks === false
			? () => {}
			: recoverFromChunkErrors({
					reload,
					onBlocked: () => (ready = true),
					claimWindowMs: options.claimWindowMs,
				});
	void check();

	return {
		get ready() {
			return ready;
		},
		get required() {
			return required;
		},
		get dirty() {
			return isFormDirty();
		},
		check,
		apply,
		stop() {
			clearInterval(timer);
			clearTimeout(grace);
			document.removeEventListener("visibilitychange", onWake);
			removeEventListener("online", onOnline);
			stopChunks();
		},
	};
}
