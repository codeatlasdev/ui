// What `workarounds` and `get_issue_fix` need a release's text to cite (#2834).
import type { ReleasePage } from "../../../site/src/lib/changelog/model.ts";
import { paragraphs } from "../src/cli/issue-fixes.ts";

/**
 * The paragraphs of the CHANGELOG section that cite an issue the rest of the release does not: `workarounds` and
 * `get_issue_fix` answer from this text, and a page written by hand cites a part of what shipped (#2834).
 */
function uncited(changelogMd: string, said: string): string[] {
	const numbers = (text: string) =>
		[...text.matchAll(/(?:#|\/issues\/)(\d+)\b/g)].map((m) => m[1] as string);
	const known = new Set(numbers(said));
	return paragraphs(changelogMd).filter((p) => {
		const fresh = numbers(p).filter((n) => !known.has(n));
		for (const n of fresh) known.add(n);
		return fresh.length > 0;
	});
}

/** `body` with the changesets' paragraphs about issues its own lists of changes do not cite. */
export function withUncited(body: string, changelogMd: string | undefined): string {
	// Only what is under the lists of changes is read for an issue, so only that counts as said.
	const listed = body.slice(Math.max(0, body.search(/^## (?:Changesets|All changes)/m)));
	const rest = changelogMd ? uncited(changelogMd, listed) : [];
	return rest.length
		? `${body}\n## Also in the changesets\n\n${rest.map((t) => `- ${t.trim()}`).join("\n")}\n`
		: body;
}

/** Per version, what changes for an app that did nothing about it (`get_migration`, `migrate`). */
export const behaviourOf = (pages: readonly ReleasePage[]) =>
	Object.fromEntries(
		pages.map((p) => [
			p.version,
			p.behaviour.map(({ title, fix, detect }) => ({ title, fix, ...(detect && { detect }) })),
		])
	);
