import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { groupPages } from "../../../../site/scripts/docs-groups.ts";

it("the page of every docs group lists its pages as they are now (#2800)", () => {
	const stale = [...groupPages()].filter(([path, text]) => readFileSync(path, "utf8") !== text);
	expect(
		stale.map(([path]) => path),
		"run `bun site/scripts/docs-groups.ts`"
	).toEqual([]);
});
