/**
 * A skill directory of a project against what `init --agents` wants there: a link into the installed package or a
 * stamped copy (`skills.ts`). `inspect` and `doctor` read the state, `init --write` writes the skill.
 */
import {
	existsSync,
	lstatSync,
	mkdirSync,
	readFileSync,
	readlinkSync,
	realpathSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { assertWritable } from "../paths.ts";
import { filesUnder, STAMP } from "./skills.ts";

export type SkillState =
	| { state: "missing" }
	| { state: "foreign" }
	| { state: "managed"; version: string | null; same: boolean };

/** A link `init` wrote: it points into the skills of an installed package (a Windows junction reads back absolute). */
const OUR_LINK = /node_modules\/@codeatlasdev\/ui\/skills\/[^/]+\/?$/;

const real = (path: string): string | null => {
	try {
		return realpathSync(path);
	} catch {
		return null;
	}
};

/**
 * What `dir` holds compared to what the plan wants there (a link to `link`, relative to the parent of `dir`, or
 * `files`): nothing, a skill that is not ours, or ours (and whether it is what the plan wants). A copy where a link is
 * wanted is ours and out of date; `files` is read only when a copy has to be compared.
 */
export function skillState(
	dir: string,
	files: () => Map<string, Buffer>,
	link: string | null = null
): SkillState {
	const at = lstatSync(dir, { throwIfNoEntry: false });
	if (!at) return { state: "missing" };
	if (at.isSymbolicLink()) {
		if (!OUR_LINK.test(readlinkSync(dir).replaceAll("\\", "/"))) return { state: "foreign" };
		const now = real(dir);
		const same = link !== null && now !== null && now === real(resolve(dirname(dir), link));
		return { state: "managed", version: null, same };
	}
	const stamp = join(dir, STAMP);
	if (!existsSync(stamp)) return { state: "foreign" };
	let version: string | null = null;
	try {
		version = JSON.parse(readFileSync(stamp, "utf8")).version ?? null;
	} catch {
		// an unreadable stamp: ours, and out of date
	}
	if (link !== null) return { state: "managed", version, same: false };
	const want = files();
	const onDisk = filesUnder(dir);
	const same =
		onDisk.length === want.size &&
		onDisk.every((f) => {
			const body = want.get(f);
			return (
				body !== undefined &&
				statSync(join(dir, f)).size === body.length &&
				readFileSync(join(dir, f)).equals(body)
			);
		});
	return { state: "managed", version, same };
}

/** The folder of a skill, refused when its parent leaves the project: writing a skill removes what was there. */
export function skillDir(root: string, path: string): string {
	assertWritable(root, dirname(path));
	return join(root, path);
}

/**
 * Replaces what is ours at `dir` with a link to `link` (a junction on Windows, which needs no privilege), or with a
 * copy of `files` when there is no link to make or the file system refuses it.
 */
export function writeSkill(
	dir: string,
	files: () => Map<string, Buffer>,
	link: string | null
): "link" | "copy" {
	rmSync(dir, { recursive: true, force: true });
	if (link !== null)
		try {
			mkdirSync(dirname(dir), { recursive: true });
			symlinkSync(link, dir, "junction");
			return "link";
		} catch {
			// no links on this file system: a copy, which the next `init` refreshes
		}
	for (const [file, body] of files()) {
		mkdirSync(dirname(join(dir, file)), { recursive: true });
		writeFileSync(join(dir, file), body);
	}
	return "copy";
}
