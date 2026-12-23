// Between the build and the upload of the site: brings back the `/_astro/` files of recent deploys. A deploy replaces
// every file and their names carry a hash, so a page opened before it could not load its next island (#2785).
//
// The live site says what it has: `/deploy-files.json` maps each file to the day a build last had it.
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { SITE } from "../../packages/ui/src/cli/agent-guide.ts";

const DIST = fileURLToPath(new URL("../dist", import.meta.url));
const LIST = "deploy-files.json";
const DAYS = 14;
/** Cloudflare Pages takes 20,000 files a deploy. */
const MOST_FILES = 19_000;
const DAY = 86_400_000;

/** File to the time of the last build that had it. */
export type DeployFiles = Record<string, string>;

/** The files to bring from the live site: not in this build, in one of the last 14 days, newest first, up to `room`. */
export function filesToKeep(
	live: DeployFiles,
	built: ReadonlySet<string>,
	now: Date,
	room: number
) {
	return Object.entries(live)
		.filter(
			([file, last]) =>
				/^[\w.@~-]+$/.test(file) &&
				!built.has(file) &&
				now.getTime() - Date.parse(last) < DAYS * DAY
		)
		.sort(([, a], [, b]) => Date.parse(b) - Date.parse(a))
		.slice(0, Math.max(0, room));
}

/** The list of the live site; empty when it has none yet: this deploy publishes the first. */
async function liveFiles(site: string): Promise<DeployFiles> {
	const response = await fetch(`${site}/${LIST}`);
	return response.ok ? ((await response.json()) as DeployFiles) : {};
}

async function main(site: string) {
	const now = new Date();
	const built = readdirSync(join(DIST, "_astro"));
	const total = readdirSync(DIST, { recursive: true }).length;
	const live = await liveFiles(site);
	const keep = filesToKeep(live, new Set(built), now, MOST_FILES - total);
	const list: DeployFiles = Object.fromEntries(built.map((file) => [file, now.toISOString()]));
	const queue = [...keep];
	const missing: string[] = [];
	await Promise.all(
		Array.from({ length: 16 }, async () => {
			for (let next = queue.pop(); next; next = queue.pop()) {
				const [file, last] = next;
				const response = await fetch(`${site}/_astro/${file}`);
				if (!response.ok) {
					missing.push(file);
					continue;
				}
				writeFileSync(join(DIST, "_astro", file), new Uint8Array(await response.arrayBuffer()));
				list[file] = last;
			}
		})
	);
	writeFileSync(join(DIST, LIST), JSON.stringify(list));
	console.log(
		`${built.length} files of this build, ${keep.length - missing.length} kept from recent deploys`
	);
	if (missing.length) console.warn(`the live site lists but does not have: ${missing.join(", ")}`);
}

// `bun site/scripts/keep-assets.ts [address]`: another address is for trying it out.
if (import.meta.main) await main(process.argv[2] ?? SITE);
