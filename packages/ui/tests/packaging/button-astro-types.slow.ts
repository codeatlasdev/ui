import { describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { toTSX } from "../../../../site/node_modules/@astrojs/svelte/dist/editor.cjs";

const PKG = join(import.meta.dir, "../..");
const SITE = join(PKG, "../../site");
const BUTTON = join(PKG, "src/lib/components/Button");

// #2803: `<Button client:load>` in an .astro file failed `astro check` with ts(2590). This types the component the way
// Astro's language server does (`toTSX`) and checks it with tsc, without the minute a whole `astro check` takes.
describe("Button in an .astro file", () => {
	it("type-checks as an island and still tells a link from a button", () => {
		const root = mkdtempSync(join(SITE, ".astro-fixture-"));
		try {
			const source = readFileSync(join(BUTTON, "Button.svelte"), "utf8");
			const component = toTSX(source, "Button").replace(
				/(from |import\()(['"])(\.\.?\/[^'"]+)\2/g,
				(_, lead, q, path) => `${lead}${q}${join(BUTTON, path)}${q}`
			);
			writeFileSync(join(root, "button.tsx"), component);
			writeFileSync(
				join(root, "use.tsx"),
				`import Button from "./button";
export const ok = [
	<Button client:load>Island</Button>,
	<Button client:load href="/a" download="a.csv">Link</Button>,
	<Button client:load type="submit" form="f">Send</Button>,
];
// @ts-expect-error not a variant
export const variant = <Button variant="nope">Bad</Button>;
`
			);
			writeFileSync(
				join(root, "tsconfig.json"),
				JSON.stringify({
					extends: "astro/tsconfigs/strict",
					compilerOptions: {
						noEmit: true,
						jsx: "preserve",
						jsxImportSource: "astro",
						types: ["astro/client"],
						allowImportingTsExtensions: true,
					},
					include: ["use.tsx"],
					exclude: [],
				})
			);
			const tsc = Bun.spawnSync([join(PKG, "node_modules/.bin/tsc"), "-p", root], { cwd: root });
			// The component's own virtual file has noise `astro check` never reports; the consumer's lines are what it prints.
			const reported = tsc.stdout
				.toString()
				.split("\n")
				.filter((line) => line.startsWith("use.tsx"));
			expect(reported).toEqual([]);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	}, 60_000);
});
