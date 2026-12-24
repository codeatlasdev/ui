import type { DocsNavGroup } from "@codeatlasdev/ui";
import { releasePath, type ReleasePage } from "./model.ts";

/** The menu beside the changelog: every release by major, so a release page has the frame of a page of the docs. */
export function releaseNav(pages: readonly ReleasePage[]): DocsNavGroup[] {
	const majors = Map.groupBy(pages, (p) => p.version.split(".")[0]);
	return [
		{ items: [{ href: "/changelog/", title: "All releases" }] },
		...[...majors].map(([major, of]) => ({
			label: `${major}.x`,
			items: of.map((p) => ({ href: releasePath(p.version), title: p.version })),
		})),
	];
}
