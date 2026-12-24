import { probeFrames } from "../utils/frame-probe.js";
import {
	lowPerformance,
	PERF_PREFERENCES,
	type PerfMode,
	type PerfPreference,
} from "../utils/perf.js";
import { webglAvailable } from "../utils/webgl.js";
import { reducedMotion } from "./reduced-motion.svelte.js";
import { pageVisibility } from "./visibility.svelte.js";

const KEY = "ca-perf";
/** The frame probe's verdict, `"low"` or `"high"`: one decision, kept across visits. */
const PROBE_KEY = "ca-perf-probe";
/** Media queries that can change the verdict while the page is open. */
const QUERIES = ["(prefers-reduced-transparency: reduce)", "(prefers-reduced-data: reduce)"];

function readPreference(): PerfPreference {
	if (typeof document === "undefined") return "high";
	try {
		const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
		if (PERF_PREFERENCES.includes(v)) return v;
	} catch {}
	// What the init script resolved from the theme: `auto` leaves its marker.
	const h = document.documentElement;
	if (h.hasAttribute("data-ca-perf-auto")) return "auto";
	return h.getAttribute("data-ca-perf") === "low" ? "low" : "high";
}

function readProbe(): PerfMode | undefined {
	if (typeof document === "undefined") return undefined;
	try {
		const v = JSON.parse(localStorage.getItem(PROBE_KEY) ?? "null");
		if (v === "low" || v === "high") return v;
	} catch {}
	return undefined;
}

function deviceLow(): boolean {
	if (typeof window === "undefined") return false;
	return lowPerformance(navigator as Navigator & Parameters<typeof lowPerformance>[0], (q) =>
		typeof window.matchMedia === "function" ? window.matchMedia(q).matches : false
	);
}

function createPerf() {
	let preference = $state<PerfPreference>(readPreference());
	let low = $state(deviceLow());
	let measured = $state<PerfMode | undefined>(readProbe());
	let teardown: (() => void) | undefined;
	let stopProbe: (() => void) | undefined;

	const mode = $derived<PerfMode>(
		preference === "auto"
			? low || measured === "low"
				? "low"
				: "high"
			: preference === "low"
				? "low"
				: "high"
	);

	/** Starts the frame probe once the page has loaded, when `auto` has no verdict yet. */
	function probe() {
		stopProbe?.();
		stopProbe = undefined;
		if (preference !== "auto" || low || measured) return;
		let cancel: (() => void) | undefined;
		let leave: (() => void) | undefined;
		const start = () => {
			leave = pageVisibility.init();
			cancel = probeFrames({
				visible: () => pageVisibility.visible,
				done: (verdict) => {
					leave?.();
					stopProbe = undefined;
					measured = verdict;
					try {
						localStorage.setItem(PROBE_KEY, JSON.stringify(verdict));
					} catch {}
					reflect();
				},
			});
		};
		if (document.readyState === "complete") start();
		else window.addEventListener("load", start, { once: true });
		stopProbe = () => {
			window.removeEventListener("load", start);
			cancel?.();
			leave?.();
		};
	}

	function reflect() {
		if (typeof document === "undefined") return;
		const h = document.documentElement;
		h.setAttribute("data-ca-perf", mode);
		h.toggleAttribute("data-ca-perf-auto", preference === "auto");
	}

	return {
		/** Resolved mode: `low` drops blur, opaque fills, flat shadows. `high` on the server. */
		get mode(): PerfMode {
			return mode;
		},
		/** The choice: `auto` (the device decides), `high` or `low`. */
		get preference(): PerfPreference {
			return preference;
		},
		/** True when this device asks for the low mode, whatever the preference (for a WebGL scene, say). */
		get deviceLow(): boolean {
			return low;
		},
		/**
		 * Whether a decorative WebGL scene or canvas is worth loading here (#746): the mode is `high`, the
		 * device did not ask for less (data saver, 2G, 2 cores or fewer, 2 GB or less, reduced data or
		 * transparency, WebKitGTK), `prefers-reduced-motion` is off and the browser can create a WebGL
		 * context. Forcing `high` does not override the device here: a decorative scene is never worth
		 * it where the device said no. `false` on the server. Reactive; read it in an `$effect` or a `$derived`.
		 */
		get allowHeavyEffects(): boolean {
			return mode === "high" && !low && !reducedMotion.value && webglAvailable();
		},
		/**
		 * What the frame probe decided in `auto`: `low` when the page ran under 25 fps right after load,
		 * `high` when it did not, `undefined` while it has not decided (or under a forced choice).
		 */
		get measured(): PerfMode | undefined {
			return measured;
		},
		/** Sets, persists and reflects the preference on `<html>`; forgets the probe's verdict, so `auto` measures anew. */
		set(p: PerfPreference) {
			if (typeof document === "undefined") return; // one store per server process
			preference = p;
			measured = undefined;
			try {
				localStorage.setItem(KEY, JSON.stringify(p));
				localStorage.removeItem(PROBE_KEY);
			} catch {}
			reflect();
			if (teardown) probe();
		},
		/**
		 * Re-reads the device and follows changes (reduced transparency or data, the connection's data
		 * saver), and in `auto` samples the frame times after load once: a median above 40 ms
		 * (under 25 fps) turns the mode `low` without a reload, never while the page is hidden, and the
		 * verdict is kept (`perf.measured`), so the mode never flips back. Call once in the root layout; returns a cleanup. The attribute is already right before
		 * this runs when the theme sets `performance` (the init script resolves it).
		 */
		init(): () => void {
			if (typeof window === "undefined") return () => {};
			preference = readPreference();
			measured = readProbe();
			const update = () => {
				low = deviceLow();
				reflect();
			};
			update();
			if (!stopProbe) probe();
			if (teardown) return teardown;
			const mqs =
				typeof window.matchMedia === "function" ? QUERIES.map((q) => window.matchMedia(q)) : [];
			const conn = (navigator as Navigator & { connection?: EventTarget }).connection;
			for (const m of mqs) m.addEventListener("change", update);
			conn?.addEventListener?.("change", update);
			teardown = () => {
				stopProbe?.();
				stopProbe = undefined;
				for (const m of mqs) m.removeEventListener("change", update);
				conn?.removeEventListener?.("change", update);
				teardown = undefined;
			};
			return teardown;
		},
	};
}

/**
 * Performance mode (#665). `perf.mode` is `high` or `low`; `perf.set("auto" | "high" | "low")` persists
 * the choice and writes `<html data-ca-perf>`, which the stylesheet reads (no blur, opaque fills, flat
 * shadows in `low`). Set `performance` in the theme so the init script applies it before first paint.
 */
export const perf = createPerf();
