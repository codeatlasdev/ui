import { describe, expect, it } from "bun:test";
import { detectEnv } from "../../src/lib/pwa/detect.js";
import { installGuide } from "../../src/lib/pwa/install-steps.js";

// #1113: the steps that install a PWA differ by system and browser. The guide is chosen from the
// detected environment, so the page never shows the steps of another system.
const UA = {
	iphoneSafari:
		"Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
	iphoneChrome:
		"Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0 Mobile/15E148 Safari/604.1",
	androidChrome:
		"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36",
	androidSamsung:
		"Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0 Mobile Safari/537.36",
	androidFirefox: "Mozilla/5.0 (Android 14; Mobile; rv:125.0) Gecko/125.0 Firefox/125.0",
	winChrome:
		"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
	winEdge:
		"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 Edg/124.0",
	macSafari:
		"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
	macFirefox:
		"Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:125.0) Gecko/20100101 Firefox/125.0",
	ipadSafari:
		"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
};
const guide = (userAgent: string, maxTouchPoints = 0) =>
	installGuide(detectEnv({ userAgent, maxTouchPoints }));

describe("installGuide (#1113)", () => {
	it("iPhone Safari: Share in the toolbar, Add to Home Screen, confirm", () => {
		expect(guide(UA.iphoneSafari)).toEqual({
			device: "ios",
			steps: ["share", "add-home", "confirm-add"],
		});
	});

	it("an iPad (Mac user agent with touch) gets the iOS steps, a Mac does not", () => {
		expect(guide(UA.ipadSafari, 5)?.device).toBe("ios");
		expect(guide(UA.macSafari)?.device).toBe("desktop");
	});

	it("another browser on iOS reaches Share through its own menu", () => {
		expect(guide(UA.iphoneChrome)).toEqual({
			device: "ios",
			steps: ["browser-share", "add-home", "confirm-add"],
		});
	});

	it("Android: the browser menu, Install app, confirm; Firefox and Samsung included", () => {
		for (const ua of [UA.androidChrome, UA.androidSamsung, UA.androidFirefox])
			expect(guide(ua)).toEqual({
				device: "android",
				steps: ["menu", "install-app", "confirm-install"],
			});
	});

	it("Chrome and Edge on a computer: the address-bar icon, then confirm", () => {
		for (const ua of [UA.winChrome, UA.winEdge])
			expect(guide(ua)).toEqual({ device: "desktop", steps: ["address-icon", "confirm-install"] });
	});

	it("Safari on a Mac adds to the Dock from the Share menu", () => {
		expect(guide(UA.macSafari)).toEqual({ device: "desktop", steps: ["mac-share", "add-dock"] });
	});

	it("a browser that cannot install (Firefox on a computer) has no guide", () => {
		expect(guide(UA.macFirefox)).toBeNull();
		expect(guide("")).toBeNull();
	});
});
