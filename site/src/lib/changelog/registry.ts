// What an update changes in an app, from the registry of a major (`packages/ui/migrations/<major>.json`), the data
// `codeatlas-ui migrate` reads. Paths start at `site/`, where Astro runs.
import { existsSync, readFileSync } from "node:fs";

const fileOf = (major: string) => `../packages/ui/migrations/${major}.json`;

/** The major a release opens, when it has a registry. */
export function majorOf(version: string): number | null {
	const [, major] = /^(\d+)\.0\.0$/.exec(version) ?? [];
	return major && existsSync(fileOf(major)) ? Number(major) : null;
}

/** The entries a minor added to the registry of its major, under the version that changed the app. */
export function minorOf(versions: string[]) {
	const [major = "", minor = ""] = (versions[0] ?? "").split(".");
	if (!existsSync(fileOf(major))) return null;
	const { entries } = JSON.parse(readFileSync(fileOf(major), "utf8")) as {
		entries: { since?: string }[];
	};
	const known = new Set(entries.map((e) => e.since));
	const since = versions.filter((v) => /^\d+\.[1-9]\d*\.0$/.test(v) && known.has(v));
	if (!since.length) return null;
	return {
		major: Number(major),
		since,
		from: `${major}.${Number(minor) - 1}`,
		to: `${major}.${minor}`,
	};
}
