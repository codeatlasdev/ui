import type { Env } from "./detect.js";

/** The steps that install the app in the detected browser and system. */
export interface InstallGuide {
	/** Which kind of device the steps are for; the mocks draw this device. */
	device: "ios" | "android" | "desktop";
	/** Step ids in order. Each one has its text and its mock in `InstallGuide`; ids are stable. */
	steps: string[];
}

/**
 * The install steps for a browser and a system, from `detectEnv()`: pure, so a server, a test or a help
 * page can feed it any user agent. `null` where the browser cannot install a web app (Firefox on a
 * computer, an unknown system): show nothing instead of the steps of another one.
 */
export function installGuide({
	platform,
	browser,
}: Pick<Env, "platform" | "browser">): InstallGuide | null {
	if (platform === "ios" || platform === "ipados")
		return {
			device: "ios",
			steps: [browser === "safari" ? "share" : "browser-share", "add-home", "confirm-add"],
		};
	if (platform === "android")
		return { device: "android", steps: ["menu", "install-app", "confirm-install"] };
	if (platform === "macos" && browser === "safari")
		return { device: "desktop", steps: ["mac-share", "add-dock"] };
	const desktop =
		platform === "macos" ||
		platform === "windows" ||
		platform === "linux" ||
		platform === "chromeos";
	if (desktop && (browser === "chrome" || browser === "edge" || browser === "opera"))
		return { device: "desktop", steps: ["address-icon", "confirm-install"] };
	return null;
}
