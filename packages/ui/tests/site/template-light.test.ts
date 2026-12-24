import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { screens, starters } from "../../../../site/src/data/templates.ts";
import { lightOf } from "../../../../site/src/lib/template-light.ts";

const SRC = join(import.meta.dir, "../../../../site/src");

describe("template pictures", () => {
	it("stand on the colour of the theme their page wears", async () => {
		const routes = [...starters.map((s) => s.open), ...screens.flatMap((g) => g.pages)].map((p) =>
			typeof p === "string" ? p : p.href
		);
		for (const route of routes) {
			const page = readFileSync(join(SRC, "pages", route, "index.astro"), "utf8");
			const from = /import \{ theme \} from "~\/(templates\/[^"]+)"/.exec(page)?.[1];
			const { theme } = await import(join(SRC, `${from}.ts`));
			expect([route, lightOf(route)]).toEqual([route, `--product:${theme.presets[0].color}`]);
		}
	});
});
