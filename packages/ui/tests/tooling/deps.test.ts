import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HOLDS } from "../../../../scripts/deps/holds.ts";
import { ageMs, bump, type Pin, pinsOf, rowOf, table } from "../../../../scripts/deps/plan.ts";

const NOW = Date.parse("2026-12-21T22:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const pin = (name: string, range: string, where = "package.json#catalog"): Pin => ({
	name,
	range,
	where,
});
const row = (name: string, range: string, time: Record<string, string>, holds = HOLDS) =>
	rowOf(
		[pin(name, range)],
		{ latest: Object.keys(time).at(-1) as string, time },
		NOW,
		ageMs("3d"),
		holds
	);

describe("bun run deps (#2148)", () => {
	it("tells ready, aging and held apart", () => {
		expect(row("vite", "8.4.4", { "8.4.4": ago(9), "8.4.5": ago(5) })).toMatchObject({
			status: "ready",
			to: "8.4.5",
		});
		// `bun outdated` says nothing here: the guard hides the version.
		expect(row("shiki", "4.6.1", { "4.6.1": ago(9), "4.7.0": ago(1) })).toMatchObject({
			status: "aging",
			clears: ago(-2),
		});
		expect(row("typescript", "6.0.3", { "6.0.3": ago(90), "7.1.2": ago(4) })).toMatchObject({
			status: "held",
			why: expect.stringContaining("no JS API"),
		});
		expect(row("clsx", "2.1.1", { "2.1.1": ago(400) }).status).toBe("current");
	});

	it("offers the newest version old enough when latest is not", () => {
		const r = row("astro", "7.5.1", {
			"7.5.1": ago(20),
			"7.5.2": ago(6),
			"7.5.3-beta.1": ago(5),
			"7.5.3": ago(0),
		});
		expect(r).toMatchObject({ status: "ready", to: "7.5.2", latest: "7.5.3", clears: ago(-3) });
	});

	it("bumps every pin of a ready package and nothing else", () => {
		const source = `{ "devDependencies": { "vite": "^8.4.4", "vite-extra": "8.4.4" }, "peerDependencies": { "vite": "^6 || ^8.0.0" } }`;
		const ready = rowOf(
			[pin("vite", "^8.4.4", "site/package.json#devDependencies")],
			{ latest: "8.4.5", time: { "8.4.4": ago(9), "8.4.5": ago(5) } },
			NOW,
			0
		);
		expect(bump("site/package.json", source, [ready])).toBe(source.replace("^8.4.4", "^8.4.5"));
		expect(bump("package.json", source, [ready])).toBe(source);
	});

	it("reads pins, not workspace links or peer ranges", () => {
		const pkg = {
			workspaces: { catalog: { svelte: "5.59.2" } },
			dependencies: { "@codeatlasdev/ui": "workspace:*", clsx: "2.1.1" },
			devDependencies: { svelte: "catalog:" },
			peerDependencies: { vite: "^8.0.0" },
		};
		expect(pinsOf("package.json", pkg).map((p) => `${p.name}@${p.range} ${p.where}`)).toEqual([
			"svelte@5.59.2 package.json#catalog",
			"clsx@2.1.1 package.json#dependencies",
		]);
	});

	it("prints what blocks each one", () => {
		const text = table([
			row("typescript", "6.0.3", { "6.0.3": ago(90), "7.1.2": ago(4) }),
			row("shiki", "4.6.1", { "4.6.1": ago(9), "4.7.0": ago(1) }),
			row("clsx", "2.1.1", { "2.1.1": ago(400) }),
		]);
		expect(text).toContain(
			"aging  shiki       4.6.1 -> 4.7.0  latest clears the release-age guard on 2026-12-23 22:00 UTC"
		);
		expect(text.split("\n").at(-1)).toBe("deps: 1 of 3 at latest; 0 ready, 1 aging, 1 held");
	});

	it("holds the same packages Dependabot ignores", () => {
		const yml = readFileSync(join(import.meta.dir, "../../../../.github/dependabot.yml"), "utf8");
		const { updates } = Bun.YAML.parse(yml) as {
			updates: { "package-ecosystem": string; ignore?: { "dependency-name": string }[] }[];
		};
		const ignored = updates.find((u) => u["package-ecosystem"] === "bun")?.ignore ?? [];
		expect(ignored.map((i) => i["dependency-name"]).sort()).toEqual(
			HOLDS.map((h) => h.name).sort()
		);
	});
});
