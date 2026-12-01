import { cdp } from "vitest/browser";

/** Sets `prefers-reduced-motion` for the browser under test. */
export const reduce = (on: boolean) =>
	cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: on ? "reduce" : "no-preference" }],
	});

/** Two animation frames: the one an observer callback needs to run, and the one after it. */
export const frames = () =>
	new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
