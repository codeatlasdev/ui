// The numbers the site says about the library, counted at build time from what ships: never typed by hand (#2311).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { STYLES } from "../../../packages/ui/src/lib/theme/define.ts";
import catalog from "../../public/api/v1/catalog.json";
import { LISTED } from "../lib/gallery-items.ts";

/** `repo` is the root of the repository: a bundled page no longer sits where its source does. */
export function libraryFacts(repo: string) {
	const dir = join(repo, ".agents/skills/codeatlas-ui/references/components");
	const live = readdirSync(dir).filter(
		(f) => f.endsWith(".md") && !/^\*\*Deprecated/m.test(readFileSync(join(dir, f), "utf8"))
	);
	return {
		/** Exported components, without the deprecated ones. */
		components: live.length,
		/** Numbered demos of a component or an effect. */
		demos: catalog.count,
		/** Whole pages: the templates, each counted once (the admin's pages are the app's behind a sign-in). */
		pages: LISTED.filter((i) => i.kind === "page").length,
		surfaces: STYLES.length,
	};
}
