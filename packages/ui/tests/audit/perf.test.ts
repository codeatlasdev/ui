import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { themeScript } from "../../src/lib/integrations/head/theme-script.js";
import { lowPerformance, type PerfSignals } from "../../src/lib/utils/perf.js";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

// #665: `auto` resolves from the device, the same way in the init script (before first paint) and in the
// `perf` store. Inputs are injected, so the verdict is deterministic.
const STRONG: PerfSignals = {
	userAgent:
		"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
	hardwareConcurrency: 12,
	deviceMemory: 8,
	connection: { saveData: false, effectiveType: "4g" },
};
const none = () => false;
const WEBKITGTK =
	"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";

describe("lowPerformance (#665)", () => {
	it("a strong desktop is high", () => {
		expect(lowPerformance(STRONG, none)).toBe(false);
		// Signals a browser does not expose (Safari has no deviceMemory or connection) are not a verdict.
		expect(lowPerformance({ userAgent: STRONG.userAgent }, none)).toBe(false);
	});

	it.each([
		["2 cores", { hardwareConcurrency: 2 }],
		["2 GB", { deviceMemory: 2 }],
		["save-data", { connection: { saveData: true } }],
		["2g", { connection: { effectiveType: "2g" } }],
		["slow-2g", { connection: { effectiveType: "slow-2g" } }],
		["WebKitGTK (Tauri, Epiphany on Linux)", { userAgent: WEBKITGTK }],
	] as const)("%s is low", (_, patch) => {
		expect(lowPerformance({ ...STRONG, ...patch }, none)).toBe(true);
	});

	it.each(["(prefers-reduced-transparency: reduce)", "(prefers-reduced-data: reduce)"])(
		"%s is low",
		(query) => {
			expect(lowPerformance(STRONG, (q) => q === query)).toBe(true);
		}
	);

	it("Chrome, Android and Safari on their own platforms are not WebKitGTK", () => {
		for (const ua of [
			"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
			"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36",
			"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
			"Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
		])
			expect(lowPerformance({ ...STRONG, userAgent: ua }, none), ua).toBe(false);
	});
});

describe("init script: performance (#665)", () => {
	const html = document.documentElement;
	let reduceTransparency = false;
	const run = (performance?: "auto" | "high" | "low") =>
		new Function(themeScript(performance ? { performance } : {}))();
	/** The script reads the real `navigator`: pin it, or the verdict follows the host (#1431: happy-dom's
	 * UA carries the host OS, and on the Linux CI runner it reads as WebKitGTK). */
	const device = (signals: PerfSignals) => {
		for (const [k, v] of Object.entries({ hardwareConcurrency: 8, deviceMemory: 8, ...signals }))
			Object.defineProperty(navigator, k, { configurable: true, value: v });
	};

	beforeEach(() => {
		localStorage.clear();
		for (const a of [...html.attributes]) html.removeAttribute(a.name);
		reduceTransparency = false;
		device(STRONG);
		window.matchMedia = ((q: string) => ({
			get matches() {
				return q.includes("reduced-transparency") && reduceTransparency;
			},
			addEventListener() {},
		})) as unknown as typeof window.matchMedia;
	});

	it("a theme without `performance` writes nothing (high, no extra bytes)", () => {
		run();
		expect(html.hasAttribute("data-ca-perf")).toBe(false);
		expect(themeScript({})).not.toContain("ca-perf");
	});

	it("auto resolves before first paint and marks the page as auto", () => {
		reduceTransparency = true;
		run("auto");
		expect(html.getAttribute("data-ca-perf")).toBe("low");
		expect(html.hasAttribute("data-ca-perf-auto")).toBe(true);
		reduceTransparency = false;
		run("auto");
		expect(html.getAttribute("data-ca-perf")).toBe("high");
	});

	it("auto reads the device itself: a WebKitGTK shell starts low", () => {
		device({ userAgent: WEBKITGTK });
		run("auto");
		expect(html.getAttribute("data-ca-perf")).toBe("low");
	});

	it("the user's stored choice wins over the theme default; an unknown one is dropped", () => {
		localStorage.setItem("ca-perf", '"low"');
		run("auto");
		expect(html.getAttribute("data-ca-perf")).toBe("low");
		expect(html.hasAttribute("data-ca-perf-auto")).toBe(false);
		localStorage.setItem("ca-perf", '"turbo"');
		run("high");
		expect(html.getAttribute("data-ca-perf")).toBe("high");
		expect(localStorage.getItem("ca-perf")).toBeNull();
	});

	it("auto applies the frame probe's earlier verdict before first paint; a forced choice ignores it", () => {
		localStorage.setItem("ca-perf-probe", '"low"');
		run("auto");
		expect(html.getAttribute("data-ca-perf")).toBe("low");
		localStorage.setItem("ca-perf-probe", '"high"');
		run("auto");
		expect(html.getAttribute("data-ca-perf")).toBe("high");
		localStorage.setItem("ca-perf-probe", '"low"');
		run("high");
		expect(html.getAttribute("data-ca-perf")).toBe("high");
		localStorage.setItem("ca-perf-probe", '"slow"');
		run("auto");
		expect(html.getAttribute("data-ca-perf")).toBe("high");
		expect(localStorage.getItem("ca-perf-probe")).toBeNull();
	});
});
