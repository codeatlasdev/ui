// Which release has the fix of an issue, and what its notes say (#2233): the changesets name the issue they close. The
// notes of the installed package answer offline (`dist/releases.json`); the ones written since come from the site.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { SITE } from "./agent-guide.ts";
import { PACKAGE } from "./check/catalog.ts";

/** The slice of `dist/releases.json` this reads: versions newest first, and each release as markdown. */
export interface Releases {
	versions: readonly string[];
	releases: Readonly<Record<string, string>>;
}

export interface IssueFix {
	/** The newest release whose notes cite the issue (of the installed notes, when they do): by then all of it is out. */
	releasedIn: string;
	/** The paragraphs that cite it, newest release first. */
	notes: string[];
}

export interface Fixes {
	found: Map<number, IssueFix>;
	/** Every release looked at, newest first. */
	versions: string[];
	/** `false` when the releases after the installed notes could not be read. */
	complete: boolean;
}

/**
 * The changes of a release: each "- " entry cut into its paragraphs, without the commit hash. A nested item stands alone,
 * except under a sentence that ends in ":": the list is what that sentence says.
 */
export function paragraphs(release: string): string[] {
	const changes = release.slice(Math.max(0, release.search(/^## (?:Changesets|All changes)/m)));
	const out: string[] = [];
	let opensList = false;
	for (const raw of changes.split(/\n(?=- )|\n[ \t]*\n|\n(?= +- )/)) {
		const text = raw.trim().replace(/\s*\n\s*/g, " ");
		if (opensList && /^\s+- /.test(raw)) out.push(`${out.pop()} ${text}`);
		else {
			out.push(text.replace(/^- (?:[0-9a-f]{7,}: )?/, ""));
			opensList = text.endsWith(":");
		}
	}
	return out;
}

const citing = (text: string, issue: number): string[] =>
	paragraphs(text).filter((p) => new RegExp(`(?:#|/issues/)${issue}(?!\\d)`).test(p));

/** The releases the site has and `known` does not, or `undefined` when it cannot be read. */
async function newer(known: readonly string[], f: typeof fetch): Promise<Releases | undefined> {
	const read = async (path: string) => {
		const res = await f(`${SITE}/llms/${path}.txt`, { signal: AbortSignal.timeout(10_000) });
		if (!res.ok) throw new Error(`${path}: ${res.status}`);
		return res.text();
	};
	try {
		const all = [...(await read("changelog")).matchAll(/^## (\d[\w.-]*)/gm)].map((m) => m[1]);
		const end = all.findIndex((v) => known.includes(v));
		const versions = end < 0 ? all : all.slice(0, end);
		const texts = await Promise.all(versions.map((v) => read(`changelog/${v}`)));
		return { versions, releases: Object.fromEntries(versions.map((v, i) => [v, texts[i]])) };
	} catch {
		return undefined;
	}
}

/** The release and the notes of each of `issues` that some release cites. Asks the site only when `local` lacks one. */
export async function fixesOf(
	issues: readonly number[],
	local: Releases,
	f: typeof fetch
): Promise<Fixes> {
	const found = new Map<number, IssueFix>();
	const search = ({ versions, releases }: Releases, wanted: readonly number[]) => {
		for (const issue of wanted)
			for (const version of versions) {
				const notes = citing(releases[version] ?? "", issue);
				if (!notes.length) continue;
				const fix = found.get(issue);
				if (fix) fix.notes.push(...notes);
				else found.set(issue, { releasedIn: version, notes });
			}
	};
	search(local, issues);
	if (issues.every((i) => found.has(i)))
		return { found, versions: [...local.versions], complete: true };
	const online = await newer(local.versions, f);
	if (!online) return { found, versions: [...local.versions], complete: false };
	search(
		online,
		issues.filter((i) => !found.has(i))
	);
	return { found, versions: [...online.versions, ...local.versions], complete: true };
}

/** The version of the package an app has, in its own `node_modules` or a workspace root's. */
export function installedVersion(cwd: string): string | undefined {
	for (let dir = cwd; ; dir = dirname(dir)) {
		const file = join(dir, "node_modules", PACKAGE, "package.json");
		if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")).version;
		if (dirname(dir) === dir) return undefined;
	}
}
