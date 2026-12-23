/**
 * Keeps content mounted while it plays its exit animation.
 * `present` is true while `getOpen()` is true, and after it turns false for as long as the animations
 * that the close started run, on the node or in it. With no animation (or reduced
 * motion collapsing them to zero) it drops immediately. The caller sets `data-state`.
 *
 *   const p = createPresence(() => open);
 *   {#if p.present}<div {@attach p.ref} data-state={open ? "open" : "closed"}>…</div>{/if}
 */
export interface Presence {
	readonly present: boolean;
	/** Attachment / action: registers the element whose animations gate unmounting. */
	ref(node: HTMLElement): () => void;
}

export function createPresence(getOpen: () => boolean): Presence {
	let node: HTMLElement | null = null;
	let exiting = $state(false);
	let token = 0;
	// The `{#if present}` block re-reads `present` in the same flush that flips `open`, before the
	// pre-effect below can raise `exiting`: without a bridge the node is destroyed with no exit.
	// `armed` is that bridge: set while open, spent when the pre-effect takes the close over.
	let armed = false;
	// A derived, so an effect reading `present` re-runs when its value changes and not on every flip
	// of `open`: a layer must not be torn down and reopened (a hosted menu is moved out of its dialog
	// and back) just because its exit started.
	const present = $derived(getOpen() || exiting || (armed && node !== null));

	const animations = (el: HTMLElement) => el.getAnimations({ subtree: true });

	$effect.pre(() => {
		const open = getOpen();
		if (open) {
			exiting = false;
			armed = true;
			token++;
			return;
		}
		armed = false;
		const el = node;
		if (!el) return;
		const mine = ++token;
		// Read before `data-state` flips: what the content was already playing is not the exit (#2650).
		const before = animations(el);
		// The caller flips `data-state="closed"` in the same flush; wait one frame so the
		// exit animation has been created before we look for it.
		exiting = true;
		const frame = requestAnimationFrame(() => {
			if (mine !== token) return;
			// Finite ones: an endless one never settles, and kept a closed dialog mounted for good (#1334).
			const anims = animations(el).filter(
				(a) =>
					!before.includes(a) &&
					a.playState === "running" &&
					a.effect?.getComputedTiming().endTime !== Infinity
			);
			if (anims.length === 0) {
				exiting = false;
				return;
			}
			void Promise.allSettled(anims.map((a) => a.finished)).then(() => {
				if (mine === token) exiting = false;
			});
		});
		return () => cancelAnimationFrame(frame);
	});

	return {
		get present() {
			return present;
		},
		ref(el) {
			node = el;
			return () => {
				if (node === el) node = null;
			};
		},
	};
}
