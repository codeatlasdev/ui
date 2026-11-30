export interface DirtyGuardOptions {
	/** Called when the user chooses to stay (the dialog's Keep editing): give the focus back to the form. */
	onstay?: () => void;
}

/**
 * Leave-with-unsaved-changes guard (#1077): `leave(go)` runs `go` at once when nothing is unsaved, otherwise
 * opens the confirmation (render it with `DirtyGuardDialog`) and runs `go` only if the user discards. While
 * `isDirty()` is true the browser's own `beforeunload` prompt is on too. Create it during component setup.
 */
export class DirtyGuard {
	/** Bindable by the dialog: the confirmation is showing. */
	open = $state(false);
	#isDirty: () => boolean;
	#opts: DirtyGuardOptions;
	#go: (() => void) | undefined;

	constructor(isDirty: () => boolean, opts: DirtyGuardOptions = {}) {
		this.#isDirty = isDirty;
		this.#opts = opts;
		$effect(() => {
			if (!this.#isDirty()) return;
			const block = (e: BeforeUnloadEvent) => {
				e.preventDefault();
				e.returnValue = "";
			};
			window.addEventListener("beforeunload", block);
			return () => window.removeEventListener("beforeunload", block);
		});
	}

	/** Runs `go` now (returns `true`) or after the user discards (returns `false`: cancel the navigation meanwhile). */
	leave(go: () => void): boolean {
		if (!this.#isDirty()) {
			go();
			return true;
		}
		if (!this.open) this.#go = go;
		this.open = true;
		return false;
	}

	/** Discard: close the dialog and let the pending exit happen. */
	discard() {
		const go = this.#go;
		this.#go = undefined;
		this.open = false;
		go?.();
	}

	/** Keep editing: close the dialog, drop the pending exit and refocus the form. */
	stay() {
		this.#go = undefined;
		this.open = false;
		// The dialog gives the focus back to what opened it when it closes; the form takes it after that.
		requestAnimationFrame(() => requestAnimationFrame(() => this.#opts.onstay?.()));
	}
}

export const createDirtyGuard = (isDirty: () => boolean, opts?: DirtyGuardOptions) =>
	new DirtyGuard(isDirty, opts);
