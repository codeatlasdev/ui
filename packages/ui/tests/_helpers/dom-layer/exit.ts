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
		effect: { getComputedTiming: () => ({ endTime: 250 }) },
		finished,
	} as unknown as Animation;
	const spy = spyOn(HTMLElement.prototype, "getAnimations").mockImplementation(() => [exit]);
	return { finish, restore: () => spy.mockRestore() };
}

/** One animation frame: the presence looks for the exit animation a frame after `open` turns false. */
export const frame = (): Promise<void> =>
	new Promise((resolve) => requestAnimationFrame(() => resolve()));
