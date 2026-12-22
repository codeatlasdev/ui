// Where an installed Chrome, Edge, Chromium or Brave lives (#2216). `CHROME_PATH` wins.
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";

export interface ChromeLookup {
	platform: NodeJS.Platform;
	env: Record<string, string | undefined>;
	exists(path: string): boolean;
}

const MAC = [
	"Google Chrome",
	"Microsoft Edge",
	"Chromium",
	"Brave Browser",
	"Google Chrome Canary",
];
const WINDOWS = [
	"Google\\Chrome\\Application\\chrome.exe",
	"Microsoft\\Edge\\Application\\msedge.exe",
	"Chromium\\Application\\chrome.exe",
	"BraveSoftware\\Brave-Browser\\Application\\brave.exe",
];
const LINUX = [
	"google-chrome-stable",
	"google-chrome",
	"chromium",
	"chromium-browser",
	"microsoft-edge-stable",
	"microsoft-edge",
	"brave-browser",
];

/** The paths tried, in order. */
function candidates({ platform, env }: ChromeLookup): string[] {
	if (platform === "darwin")
		return ["", env.HOME ?? ""].flatMap((root) =>
			MAC.map((app) => `${root}/Applications/${app}.app/Contents/MacOS/${app}`)
		);
	if (platform === "win32")
		return [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA]
			.filter((root) => root !== undefined)
			.flatMap((root) => WINDOWS.map((file) => `${root}\\${file}`));
	const dirs = [...(env.PATH ?? "").split(delimiter), "/usr/bin", "/snap/bin"].filter(Boolean);
	return LINUX.flatMap((name) => dirs.map((dir) => join(dir, name)));
}

const HERE: ChromeLookup = { platform: process.platform, env: process.env, exists: existsSync };

/** The browser to drive, or null when none is installed. A `CHROME_PATH` that does not exist is an error, not a miss. */
export function findChrome(lookup: ChromeLookup = HERE): string | null {
	const asked = lookup.env.CHROME_PATH;
	if (asked) {
		if (!lookup.exists(asked)) throw new Error(`CHROME_PATH=${asked} does not exist`);
		return asked;
	}
	return candidates(lookup).find(lookup.exists) ?? null;
}
