import { spyOn } from "bun:test";

/** An exit animation a test controls. */
export interface HeldExit {
	/** Ends the animation: the closing node unmounts on the next settle. */
	finish(): void;
	/** Puts `getAnimations` back. Call it in `afterEach`. */
	restore(): void;
}

/**
 * Holds every exit animation open until `finish()`. `createPresence` keeps a closing node mounted while it has a
 * running animation, and happy-dom runs none, so without this a closing overlay unmounts at once.
 */
export function holdExit(): HeldExit {
	let finish = () => {};
	const finished = new Promise<void>((resolve) => (finish = resolve));
	const exit = {
		playState: "running",
		effect: {
			target: document.body,
			getComputedTiming: () => ({ endTime: 250 }),
			getKeyframes: () => [{}, {}],
			setKeyframes() {},
		},
		finished,
	} as unknown as Animation;
	// As in a browser: the exit exists once the closed state is in the DOM.
	const spy = spyOn(HTMLElement.prototype, "getAnimations").mockImplementation(function (
		this: HTMLElement
	) {
		const closed = '[data-state="closed"]';
		return this.matches(closed) || this.querySelector(closed) ? [exit] : [];
	});
	return { finish, restore: () => spy.mockRestore() };
}

/** One animation frame: the presence looks for the exit animation a frame after `open` turns false. */
export const frame = (): Promise<void> =>
	new Promise((resolve) => requestAnimationFrame(() => resolve()));
