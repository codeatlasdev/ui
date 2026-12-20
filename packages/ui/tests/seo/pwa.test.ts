import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const {
	androidChromeIntent,
	browser,
	copyLink,
	detectEnv,
	inAppBrowser,
	installRules,
	isStandalone,
	openInBrowser,
	platform,
} = await import("../../src/lib/pwa/index.js");

const UA = {
	iphone:
		"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
	ipadOld:
		"Mozilla/5.0 (iPad; CPU OS 12_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.0 Mobile/15E148 Safari/604.1",
	mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
	androidChrome:
		"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
	samsung:
		"Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36",
	winEdge:
		"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
	linuxFirefox: "Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0",
	cros: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
	iosChrome:
		"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1",
	instagramIos:
		"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21A329 Instagram 300.0.0.29.110 (iPhone14,5; iOS 17_0; en_US; en-US; scale=3.00; 1170x2532; 500000000)",
	instagramAndroid:
		"Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 Instagram 300.0.0.29.110 Android (34/14; 420dpi; 1080x2400; Google; Pixel 8; husky; husky; en_US; 500000000)",
	facebook:
		"Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/440.0.0.0;]",
	messenger:
		"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/440.0;FBBV/1;]",
	tiktok:
		"Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 musical_ly_2023 BytedanceWebview/d8a21c6",
	wechat:
		"Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.40",
	iosWebView:
		"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
};

describe("detectEnv platform", () => {
	it("iPadOS reports a Macintosh UA: touch points make it an iPad", () => {
		expect(detectEnv({ userAgent: UA.mac, maxTouchPoints: 5 }).platform).toBe("ipados");
		expect(detectEnv({ userAgent: UA.mac, maxTouchPoints: 0 }).platform).toBe("macos");
		expect(detectEnv({ userAgent: UA.mac, maxTouchPoints: 1 }).platform).toBe("macos");
	});

	it("reads the other systems from the user agent", () => {
		const p = (userAgent: string) => detectEnv({ userAgent }).platform;
		expect(p(UA.iphone)).toBe("ios");
		expect(p(UA.ipadOld)).toBe("ipados");
		expect(p(UA.androidChrome)).toBe("android");
		expect(p(UA.winEdge)).toBe("windows");
		expect(p(UA.linuxFirefox)).toBe("linux");
		expect(p(UA.cros)).toBe("chromeos");
		expect(p("")).toBe("unknown");
	});
});

describe("detectEnv browser", () => {
	it("tells the engines apart, Edge and Samsung before Chrome", () => {
		const b = (userAgent: string) => detectEnv({ userAgent }).browser;
		expect(b(UA.androidChrome)).toBe("chrome");
		expect(b(UA.iosChrome)).toBe("chrome");
		expect(b(UA.winEdge)).toBe("edge");
		expect(b(UA.samsung)).toBe("samsung");
		expect(b(UA.linuxFirefox)).toBe("firefox");
		expect(b(UA.iphone)).toBe("safari");
		expect(b(UA.mac)).toBe("safari");
		expect(b("")).toBe("unknown");
	});
});

describe("detectEnv installed", () => {
	it("is installed in display-mode standalone and on the iOS Home Screen", () => {
		expect(detectEnv({ userAgent: UA.androidChrome, displayModeStandalone: true })).toMatchObject({
			standalone: true,
			twa: false,
			installed: true,
		});
		expect(detectEnv({ userAgent: UA.iphone, navigatorStandalone: true }).installed).toBe(true);
		expect(detectEnv({ userAgent: UA.iphone }).installed).toBe(false);
	});

	it("an android-app:// referrer is the Android app (TWA): installed", () => {
		expect(
			detectEnv({ userAgent: UA.androidChrome, referrer: "android-app://com.acme.app/" })
		).toMatchObject({ twa: true, standalone: false, installed: true });
		expect(
			detectEnv({ userAgent: UA.androidChrome, referrer: "https://google.com/" }).installed
		).toBe(false);
	});

	it("flags an in-app browser in the same read", () => {
		expect(detectEnv({ userAgent: UA.instagramIos }).inApp).toBe("instagram");
		expect(detectEnv({ userAgent: UA.iphone }).inApp).toBeNull();
	});
});

describe("runtime reads", () => {
	beforeEach(() => {
		Object.defineProperty(navigator, "userAgent", { configurable: true, value: UA.iphone });
		Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 5 });
		Object.defineProperty(navigator, "standalone", { configurable: true, value: undefined });
		window.matchMedia = ((q: string) => ({ matches: false, media: q })) as typeof matchMedia;
	});

	it("platform() and browser() read this page's navigator", () => {
		expect(platform()).toBe("ios");
		expect(browser()).toBe("safari");
	});

	it("isStandalone() follows display-mode and navigator.standalone", () => {
		expect(isStandalone()).toBe(false);
		window.matchMedia = ((q: string) => ({
			matches: q === "(display-mode: standalone)",
			media: q,
		})) as typeof matchMedia;
		expect(isStandalone()).toBe(true);
		window.matchMedia = ((q: string) => ({ matches: false, media: q })) as typeof matchMedia;
		Object.defineProperty(navigator, "standalone", { configurable: true, value: true });
		expect(isStandalone()).toBe(true);
	});
});

describe("inAppBrowser", () => {
	it("names the app that hosts the page", () => {
		expect(inAppBrowser(UA.instagramIos)).toBe("instagram");
		expect(inAppBrowser(UA.instagramAndroid)).toBe("instagram");
		expect(inAppBrowser(UA.facebook)).toBe("facebook");
		expect(inAppBrowser(UA.messenger)).toBe("messenger");
		expect(inAppBrowser(UA.tiktok)).toBe("tiktok");
		expect(inAppBrowser(UA.wechat)).toBe("wechat");
	});

	it("a WebView with no known host is `webview`; real browsers are null", () => {
		expect(inAppBrowser(UA.iosWebView)).toBe("webview");
		expect(
			inAppBrowser("Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/120 Mobile")
		).toBe("webview");
		for (const ua of [UA.iphone, UA.iosChrome, UA.androidChrome, UA.winEdge, UA.mac, UA.samsung])
			expect(inAppBrowser(ua)).toBeNull();
	});
});

describe("androidChromeIntent", () => {
	it("keeps the route fragment: host, path, query and hash", () => {
		expect(androidChromeIntent("https://x/y?z#/r")).toBe(
			"intent://x/y?z#/r#Intent;scheme=https;package=com.android.chrome;end"
		);
	});

	it("keeps the port and the http scheme; refuses other schemes", () => {
		expect(androidChromeIntent("http://localhost:5173/a")).toBe(
			"intent://localhost:5173/a#Intent;scheme=http;package=com.android.chrome;end"
		);
		expect(() => androidChromeIntent("javascript:alert(1)")).toThrow();
		expect(() => androidChromeIntent("intent://x/#Intent;end")).toThrow();
	});
});

describe("openInBrowser", () => {
	const run = async (plat: string, url = "https://x/y?z#/r") => {
		const navigated: string[] = [];
		const copied: string[] = [];
		const result = await openInBrowser(url, {
			platform: plat as never,
			navigate: (h) => navigated.push(h),
			copy: async (t) => {
				copied.push(t);
				return true;
			},
		});
		return { result, navigated, copied };
	};

	it("on Android leaves through the Chrome intent, hash included", async () => {
		const r = await run("android");
		expect(r.result).toBe("intent");
		expect(r.navigated).toEqual([
			"intent://x/y?z#/r#Intent;scheme=https;package=com.android.chrome;end",
		]);
		expect(r.copied).toEqual([]);
	});

	it("on iOS there is no intent: only Copy link", async () => {
		for (const p of ["ios", "ipados"]) {
			const r = await run(p);
			expect(r.result).toBe("copied");
			expect(r.navigated).toEqual([]);
			expect(r.copied).toEqual(["https://x/y?z#/r"]);
		}
	});

	it("reports `failed` when the copy is refused", async () => {
		const result = await openInBrowser("https://x/", {
			platform: "ios",
			copy: async () => false,
		});
		expect(result).toBe("failed");
	});
});

describe("copyLink", () => {
	it("writes to the clipboard and reports it", async () => {
		const written: string[] = [];
		Object.defineProperty(navigator, "clipboard", {
			configurable: true,
			value: { writeText: async (t: string) => void written.push(t) },
		});
		expect(await copyLink("https://x/")).toBe(true);
		expect(written).toEqual(["https://x/"]);
	});

	it("reports false when the clipboard and the fallback both refuse", async () => {
		Object.defineProperty(navigator, "clipboard", {
			configurable: true,
			value: {
				writeText: async () => {
					throw new Error("denied");
				},
			},
		});
		document.execCommand = () => false;
		expect(await copyLink("https://x/")).toBe(false);
	});
});

describe("installRules", () => {
	const DAY = 86_400_000;
	let now = 1_000_000_000_000;
	let elapsed = 0;
	const make = (o: Parameters<typeof installRules>[0] = {}) =>
		installRules({ now: () => now, elapsed: () => elapsed, ...o });
	/** A second visit: new tab session, so the session counter moves again. */
	const newSession = () => sessionStorage.clear();

	beforeEach(() => {
		localStorage.clear();
		sessionStorage.clear();
		now = 1_000_000_000_000;
		elapsed = 0;
	});

	it("never before the dwell time, and then it says how long to wait", () => {
		const r = make();
		r.valueMoment();
		elapsed = 10_000;
		expect(r.wait()).toBe(35_000);
		elapsed = 44_999;
		expect(r.wait()).toBe(1);
		elapsed = 45_000;
		expect(r.wait()).toBe(0);
	});

	it("the first session without a value moment is blocked; the second is open", () => {
		elapsed = 60_000;
		expect(make().wait()).toBeNull();
		newSession();
		expect(make().wait()).toBe(0);
	});

	it("a page load counts once per tab session, however many times rules are created", () => {
		elapsed = 60_000;
		make();
		make();
		expect(make().wait()).toBeNull();
	});

	it("a value moment opens the first session, persists, and notifies subscribers", () => {
		elapsed = 60_000;
		const r = make();
		let calls = 0;
		r.subscribe(() => calls++);
		expect(r.wait()).toBeNull();
		r.valueMoment();
		expect(calls).toBe(1);
		expect(r.wait()).toBe(0);
		newSession();
		expect(make({ sessions: 5 }).wait()).toBe(0);
	});

	it("unsubscribe stops the notifications", () => {
		const r = make();
		let calls = 0;
		const off = r.subscribe(() => calls++);
		off();
		r.valueMoment();
		expect(calls).toBe(0);
	});

	it("snooze hides for snoozeDays (7 by default) and then returns", () => {
		elapsed = 60_000;
		const r = make({ sessions: 1 });
		expect(r.wait()).toBe(0);
		r.snooze();
		expect(r.wait()).toBeNull();
		now += 6.9 * DAY;
		expect(r.wait()).toBeNull();
		now += 0.2 * DAY;
		expect(r.wait()).toBe(0);
	});

	it("snoozeDays is configurable", () => {
		elapsed = 60_000;
		const r = make({ sessions: 1, snoozeDays: 1 });
		r.snooze();
		now += 1.1 * DAY;
		expect(r.wait()).toBe(0);
	});

	it("never is permanent", () => {
		elapsed = 60_000;
		const r = make({ sessions: 1 });
		expect(r.wait()).toBe(0);
		r.never();
		now += 3650 * DAY;
		expect(r.wait()).toBeNull();
		newSession();
		expect(make({ sessions: 1 }).wait()).toBeNull();
	});

	it("an installed app is not invited again until reinstallDays (30) have passed", () => {
		elapsed = 60_000;
		const r = make({ sessions: 1 });
		expect(r.wait()).toBe(0);
		r.installed();
		expect(r.wait()).toBeNull();
		now += 29 * DAY;
		expect(r.wait()).toBeNull();
		now += 2 * DAY;
		expect(r.wait()).toBe(0);
	});

	it("state is shared by storageKey, and a custom key is independent", () => {
		elapsed = 60_000;
		make({ sessions: 1 }).never();
		expect(make({ sessions: 1 }).wait()).toBeNull();
		expect(make({ sessions: 1, storageKey: "other" }).wait()).toBe(0);
	});

	it("survives blocked storage: no throw, nothing remembered", () => {
		const real = Object.getOwnPropertyDescriptor(window, "localStorage");
		Object.defineProperty(window, "localStorage", {
			configurable: true,
			get() {
				throw new Error("blocked");
			},
		});
		try {
			elapsed = 60_000;
			const r = make();
			expect(() => r.never()).not.toThrow();
			expect(typeof r.wait()).not.toBe("undefined");
		} finally {
			if (real) Object.defineProperty(window, "localStorage", real);
		}
	});
});
