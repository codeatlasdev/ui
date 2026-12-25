import { parseChangesets } from "./changesets.ts";
import type { ReleaseData, ReleasePage } from "./model.ts";

/** Counts shown on the index card, from the generated data (or from the changesets when there is none). */
export function countsOf(data: ReleaseData | null, changelogMd: string): ReleasePage["counts"] {
	if (!data) {
		const all = parseChangesets(changelogMd);
		const features = all.filter((c) => c.kind === "feat").length;
		const changesets = all.length;
		return { changes: changesets, features, fixes: changesets - features, prs: 0, changesets };
	}
	return {
		changes: data.changes.length,
		features: data.changes.filter((c) => c.kind === "feat").length,
		fixes: data.changes.filter((c) => c.kind === "fix").length,
		prs: new Set(data.changes.map((c) => c.pr)).size,
		changesets: data.changesets.major + data.changesets.minor + data.changesets.patch,
	};
}

/** The counts of a release in one line of text. */
export function countsText({
	changes,
	prs,
	features,
	fixes,
	changesets,
}: ReleasePage["counts"]): string {
	if (!changes) return `${changesets} changesets`;
	const where = prs ? ` in ${prs} pull requests` : "";
	return `${changes} changes${where} (${features} features, ${fixes} fixes), ${changesets} changesets`;
}
