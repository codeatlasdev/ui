export type Platform =
	| "ios"
	| "ipados"
	| "android"
	| "macos"
	| "windows"
	| "linux"
	| "chromeos"
	| "unknown";

export type Browser = "chrome" | "edge" | "firefox" | "safari" | "samsung" | "opera" | "unknown";

/** What detection reads from the page. Every field is optional: a server, or a test, passes what it has. */
export interface EnvInput {
	userAgent?: string;
	/** `navigator.maxTouchPoints`: more than 1 on a "Macintosh" user agent means an iPad. */
	maxTouchPoints?: number;
	/** `document.referrer`: `android-app://<package>` when an Android app (TWA) opened the page. */
	referrer?: string;
	/** `matchMedia("(display-mode: standalone)").matches`. */
	displayModeStandalone?: boolean;
	/** `navigator.standalone`: only iOS Safari sets it, `true` from the Home Screen. */
	navigatorStandalone?: boolean;
}

export interface Env {
	platform: Platform;
	browser: Browser;
	/** Opened from the home screen or the app launcher (`display-mode: standalone`, iOS Home Screen). */
	standalone: boolean;
	/** Opened by an Android app wrapping the site (referrer `android-app://`, a Trusted Web Activity). */
	twa: boolean;
	/** `standalone` or `twa`: the app is installed and this is its window. */
	installed: boolean;
	/** The app that hosts the page when it runs in an in-app browser or a WebView, else `null`. */
	inApp: InAppBrowser | null;
}

/** The app that hosts the page, or `webview` for a WebView with no known host. */
export type InAppBrowser =
	| "instagram"
	| "facebook"
	| "messenger"
	| "tiktok"
	| "twitter"
	| "linkedin"
	| "snapchat"
	| "pinterest"
	| "line"
	| "wechat"
	| "webview";

// Messenger before Facebook: its user agent carries both marks.
const HOSTS: [InAppBrowser, RegExp][] = [
	["instagram", /instagram/i],
	["messenger", /(?<!micro)messenger/i],
	["facebook", /FBAN|FBAV|FB_IAB/],
	["tiktok", /musical_ly|tiktok|bytedance/i],
	["twitter", /twitter/i],
	["linkedin", /linkedinapp/i],
	["snapchat", /snapchat/i],
	["pinterest", /pinterest/i],
	["line", /\bLine\//],
	["wechat", /micromessenger/i],
];

/**
 * The in-app browser that hosts the page, from the user agent; `null` in a real browser. Defaults to
 * this page's user agent. An Android WebView (`; wv)`) or an iOS browser with no `Safari/` token and
 * no known host is `webview`. Installing a PWA from one of these does not work: offer
 * `openInBrowser()`.
 */
export function inAppBrowser(
	ua: string = typeof navigator === "undefined" ? "" : navigator.userAgent
): InAppBrowser | null {
	for (const [name, re] of HOSTS) if (re.test(ua)) return name;
	if (/; wv\)/.test(ua)) return "webview";
	if (/iphone|ipad|ipod/i.test(ua) && !/safari\//i.test(ua)) return "webview";
	return null;
}

function detectPlatform(ua: string, touch: number): Platform {
	if (/iphone|ipod/i.test(ua)) return "ios";
	if (/ipad/i.test(ua)) return "ipados";
	if (/android/i.test(ua)) return "android";
	if (/cros/i.test(ua)) return "chromeos";
	// iPadOS 13+ reports a Mac user agent: a touch-capable "Mac" is an iPad.
	if (/macintosh|mac os x/i.test(ua)) return touch > 1 ? "ipados" : "macos";
	if (/windows/i.test(ua)) return "windows";
	if (/linux|x11/i.test(ua)) return "linux";
	return "unknown";
}

// Order matters: Edge, Opera and Samsung also say "Chrome"; every WebKit browser says "Safari".
function detectBrowser(ua: string): Browser {
	if (/edg(e|a|ios)?\//i.test(ua)) return "edge";
	if (/opr\/|opios|opera/i.test(ua)) return "opera";
	if (/samsungbrowser/i.test(ua)) return "samsung";
	if (/firefox|fxios/i.test(ua)) return "firefox";
	if (/chrome|crios|chromium/i.test(ua)) return "chrome";
	if (/safari/i.test(ua)) return "safari";
	return "unknown";
}

/** What this page can read about itself; `{}` on the server. */
function readEnv(): EnvInput {
	if (typeof navigator === "undefined") return {};
	return {
		userAgent: navigator.userAgent,
		maxTouchPoints: navigator.maxTouchPoints,
		referrer: typeof document === "undefined" ? "" : document.referrer,
		displayModeStandalone:
			typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches,
		navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
	};
}

/**
 * The platform, browser and install state of a page, from plain inputs: pure, so a server, a test or
 * an install guide can feed it any user agent. Without an argument it reads the current page. The one
 * source of truth for `InstallPrompt` and for apps.
 */
export function detectEnv(input: EnvInput = readEnv()): Env {
	const ua = input.userAgent ?? "";
	const standalone = input.displayModeStandalone === true || input.navigatorStandalone === true;
	const twa = (input.referrer ?? "").startsWith("android-app://");
	return {
		platform: detectPlatform(ua, input.maxTouchPoints ?? 0),
		browser: detectBrowser(ua),
		standalone,
		twa,
		installed: standalone || twa,
		inApp: inAppBrowser(ua),
	};
}

/** The system of this page: `ios`, `ipados`, `android`, `macos`, `windows`, `linux`, `chromeos` or `unknown`. */
export const platform = (): Platform => detectEnv().platform;

/** The browser of this page: `chrome`, `edge`, `firefox`, `safari`, `samsung`, `opera` or `unknown`. */
export const browser = (): Browser => detectEnv().browser;

/** `true` when this page runs as the installed app: standalone window, iOS Home Screen or Android app (TWA). */
export const isStandalone = (): boolean => detectEnv().installed;
