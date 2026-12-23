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
	// The `{#if present}` block re-reads `present` in the same flush that flips `open`, before the
	// pre-effect below can raise `exiting`: without a bridge the node is destroyed with no exit.
	// `armed` is that bridge: set while open, spent when the pre-effect takes the close over.
	let armed = false;
	// A derived, so an effect reading `present` re-runs when its value changes and not on every flip
	// of `open`: a layer must not be torn down and reopened (a hosted menu is moved out of its dialog
	// and back) just because its exit started.
	const present = $derived(getOpen() || exiting || (armed && node !== null));

	/** What an element and its content play; an animation found this way always has an effect. */
	const playing = (el: HTMLElement) =>
		el.getAnimations({ subtree: true }) as (CSSAnimation & { effect: KeyframeEffect })[];

	$effect.pre(() => {
		const open = getOpen();
		if (open) {
			exiting = false;
			armed = true;
			return;
		}
		armed = false;
		const el = node;
		if (!el) return;
		let closing = true;
		// Read before `data-state` flips: what the content was already playing is not the exit (#2650). By element and
		// keyframes, not by object: a dialog that stops being modal starts its content's animations over.
		const before = playing(el);
		// The caller flips `data-state="closed"` in the same flush; wait one frame so the
		// exit animation has been created before we look for it.
		exiting = true;
		const frame = requestAnimationFrame(() => {
			const exits = playing(el).filter(
				(a) =>
					// An endless one never settles, and kept a closed dialog mounted for good (#1334).
					a.effect.getComputedTiming().endTime !== Infinity &&
					!before.some(
						(b) => b.effect.target === a.effect.target && b.animationName === a.animationName
					)
			);
			// None: this settles before the frame is painted.
			void Promise.allSettled(exits.map((a) => a.finished)).then(() => {
				if (closing) exiting = false;
			});
		});
		return () => {
			closing = false; // reopened
			cancelAnimationFrame(frame);
		};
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
