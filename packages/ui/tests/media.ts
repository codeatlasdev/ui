import { cdp, page } from "vitest/browser";
import { reducedMotion } from "../src/lib/stores/reduced-motion.svelte.js";
import { VIEWPORTS } from "./viewports";

/** `prefers-reduced-motion: reduce` for the page, and the store that mirrors it. Pair with `resetMedia` in `afterEach`. */
export async function reduceMotion(): Promise<void> {
	await cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "reduce" }],
	});
	reducedMotion.init();
}

/** A phone: a 390 px viewport and a coarse pointer (`(pointer: coarse)` matches). */
export async function touchScreen(): Promise<void> {
	await page.viewport(...VIEWPORTS.mobile);
	await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
}

export async function resetMedia(): Promise<void> {
	await cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
	});
	await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: false });
	await page.viewport(...VIEWPORTS.desktop);
	reducedMotion.init();
}

/** A silent 16-bit mono PCM WAV of `seconds` length as a blob URL a real <audio>/<video> can decode: time is real, no network is used. */
export function wavUrl(seconds: number, rate = 8000): string {
	const samples = Math.round(seconds * rate);
	const buf = new ArrayBuffer(44 + samples * 2);
	const v = new DataView(buf);
	const str = (o: number, s: string) => {
		for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
	};
	str(0, "RIFF");
	v.setUint32(4, 36 + samples * 2, true);
	str(8, "WAVE");
	str(12, "fmt ");
	v.setUint32(16, 16, true);
	v.setUint16(20, 1, true);
	v.setUint16(22, 1, true);
	v.setUint32(24, rate, true);
	v.setUint32(28, rate * 2, true);
	v.setUint16(32, 2, true);
	v.setUint16(34, 16, true);
	str(36, "data");
	v.setUint32(40, samples * 2, true);
	return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}
