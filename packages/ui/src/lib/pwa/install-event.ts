// The browser fires `beforeinstallprompt` once, often before the code that needs it has loaded: the head script
// keeps it in `window.__caInstall`, and this module takes it from there or catches it itself.

/** The Chromium event: not in `lib.dom`. */
export interface BeforeInstallPromptEvent extends Event {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const watchers = new Set<() => void>();
const notify = () => watchers.forEach((fn) => fn());

if (typeof window !== "undefined") {
	addEventListener("beforeinstallprompt", (e) => {
		e.preventDefault();
		deferred = e as BeforeInstallPromptEvent;
		notify();
	});
	addEventListener("appinstalled", () => {
		deferred = null;
		installed = true;
		notify();
	});
}

type Early = Window & { __caInstall?: BeforeInstallPromptEvent };

export function installState() {
	if (typeof window !== "undefined" && !installed)
		deferred ??= (window as Early).__caInstall ?? null;
	return { deferred, installed };
}
/** Keeps an event another listener caught, so it survives for a row mounted later. */
export function keepInstall(event: BeforeInstallPromptEvent): void {
	if (deferred === event) return;
	deferred = event;
	notify();
}
/** The event was used (it works once). */
export function takeInstall(): void {
	deferred = null;
	if (typeof window !== "undefined") delete (window as Early).__caInstall;
	notify();
}
export function watchInstall(fn: () => void): () => void {
	watchers.add(fn);
	fn();
	return () => void watchers.delete(fn);
}
