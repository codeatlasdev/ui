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

	/** What an element and its content play: the animation, its effect (one found this way has it) and how its target looks. */
	const playing = (el: HTMLElement) =>
		(el.getAnimations({ subtree: true }) as CSSAnimation[]).map((a) => {
			const effect = a.effect as KeyframeEffect;
			const { opacity, transform, height } = getComputedStyle(effect.target as Element);
			return [a, effect, { opacity, transform, height }] as const;
		});

	$effect.pre(() => {
		const open = getOpen();
		const el = node;
		armed = open;
		exiting = !open && el !== null;
		if (!el) return;
		// Read before `data-state` flips: what the content was already playing is not the exit (#2650). By element and
		// keyframes, not by object: a dialog that stops being modal starts its content's animations over.
		const before = playing(el);
		// The caller flips `data-state` in the same flush; wait one frame so the animations of the new state are there.
		let frame = requestAnimationFrame(() => {
			const ends = playing(el).map(([a, effect]) => {
				const was = before.filter((b) => b[1].target === effect.target);
				// An endless one never settles, and kept a closed dialog mounted for good (#1334).
				if (
					effect.getComputedTiming().endTime === Infinity ||
					was.some((b) => b[0].animationName === a.animationName)
				)
					return null;
				// Turned around halfway: it goes on from how it looks, not from its first keyframe (#2651).
				const [first, ...rest] = effect.getKeyframes();
				if (was[0]) effect.setKeyframes([{ ...first, ...was[0][2] }, ...rest]);
				return a.finished;
			});
			// None: this settles before the frame is painted.
			void Promise.allSettled(ends).then(() => {
				if (frame) exiting = false;
			});
		});
		return () => {
			cancelAnimationFrame(frame);
			frame = 0;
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
