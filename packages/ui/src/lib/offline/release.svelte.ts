// ─── Release watcher: a new version is out, reload safely, recover from a missing chunk ──────────

import type { AutoApply } from "./auto-apply.svelte.js";
import {
	type ChunkRecoveryOptions,
	claimChunkReload,
	isChunkLoadError,
	recoverFromChunkErrors,
} from "./chunk-error.js";
import { clearFormDirty, isFormDirty, trackEdits } from "./form-dirty.js";
import { SKIP_WAITING } from "./worker.js";

export type { AutoApply, ChunkRecoveryOptions };
export { claimChunkReload, clearFormDirty, isChunkLoadError, isFormDirty, recoverFromChunkErrors };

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
	/**
	 * Takes a waiting version by itself, once per version: while the tab is `hidden`, on a `navigation` to another
	 * path, or after five `idle` minutes. Never over typed input, `data-ca-dirty`, an open dialog, playing media or
	 * a required update (its dialog asks). Unset: only `apply()` reloads.
	 */
	autoApply?: AutoApply[];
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
	const { reload = () => location.reload() } = options;
	const sw = inert ? undefined : (navigator.serviceWorker as ServiceWorkerContainer | undefined);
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
		if (inert) return;
		try {
			const reg = await registration();
			if (reg) {
				watch(reg);
				await reg.update();
				if (reg.waiting && sw?.controller) ready = true;
			}
			const answer = await options.poll?.();
			if (answer === "required")
				grace ??= setTimeout(() => (required = true), options.graceMs ?? 30_000);
			if (answer) ready = true;
		} catch {
			// Offline or the worker script is unreachable: the next wake asks again.
		}
	}

	async function apply({ force = false }: { force?: boolean } = {}) {
		if (inert || (!force && isFormDirty())) return "blocked" as const;
		const waiting = (await registration())?.waiting;
		if (waiting && sw) {
			sw.addEventListener("controllerchange", reload, { once: true });
			waiting.postMessage({ type: SKIP_WAITING });
		} else reload();
		return "reloading" as const;
	}

	const listening = new AbortController();
	const watcher: ReleaseWatch = {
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
			clearTimeout(grace);
			listening.abort();
		},
	};
	// On the server it stays as it is: nothing to watch.
	if (inert) return watcher;
	const onWake = () => {
		if (document.visibilityState === "visible") void check();
	};
	document.addEventListener("visibilitychange", onWake, listening);
	addEventListener("online", () => void check(), listening);
	const timer = setInterval(() => void check(), (options.intervalMinutes ?? 30) * 60_000);
	const stopChunks =
		options.recoverChunks !== false &&
		recoverFromChunkErrors({
			reload,
			onBlocked: () => (ready = true),
			claimWindowMs: options.claimWindowMs,
		});
	listening.signal.addEventListener("abort", () => {
		clearInterval(timer);
		if (stopChunks) stopChunks();
	});
	const checked = check();
	const when = options.autoApply;
	// Its own chunk: an app without `autoApply` downloads none of it.
	if (when)
		void import("./auto-apply.svelte.js").then((m) =>
			m.autoApply(when, watcher, checked, () => grace !== undefined, listening.signal)
		);
	return watcher;
}
