import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildTokens, publicTokensModule } from "../../scripts/manifest/tokens.ts";
import { designDefaults, ROLE_TOKENS } from "../../src/lib/theme/define.js";
import { PUBLIC_TOKEN_LIST } from "../../src/lib/theme/public-tokens.ts";

const styles = join(import.meta.dir, "../../src/lib/styles");
const read = (rel: string) =>
	readFileSync(join(styles, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
/** Every `--ca-*` a stylesheet declares (not reads), found without the manifest's parser. */
const declared = (rel: string) =>
	new Set([...read(rel).matchAll(/(--ca-[\w-]+)\s*:/g)].map((m) => m[1]));
const listed = new Set(
	PUBLIC_TOKEN_LIST.split(/\s+/)
		.filter(Boolean)
		.map((n) => `--ca-${n}`)
);
const tokens = buildTokens();

describe("public token list (#677)", () => {
	it("lists every token the core sheets declare: a new public token cannot ship unlisted", () => {
		for (const sheet of [
			"tokens.css",
			"springs.css",
			...readdirSync(join(styles, "presets")).map((f) => `presets/${f}`),
		])
			for (const name of declared(sheet)) expect(listed.has(name), `${name} (${sheet})`).toBe(true);
	});

	it("lists every token defineTheme writes or resets", () => {
		for (const name of [...Object.keys(designDefaults()), ...Object.values(ROLE_TOKENS)])
			expect(listed.has(name), name).toBe(true);
	});

	it("tokens.json marks exactly the listed tokens public and carries the rest as internal", () => {
		expect(new Set(tokens.filter((t) => t.public).map((t) => t.name))).toEqual(listed);
		expect(tokens.find((t) => t.name === "--ca-radius-base")?.public).toBe(true);
		expect(tokens.find((t) => t.name === "--ca-chip-bg")).toMatchObject({ public: false });
	});

	it("tokens.json holds every --ca-* any stylesheet declares", () => {
		const all = new Set(tokens.map((t) => t.name));
		const sheets = [
			...readdirSync(styles).filter((f) => f.endsWith(".css")),
			...readdirSync(join(styles, "presets")).map((f) => `presets/${f}`),
		];
		for (const sheet of sheets)
			for (const name of declared(sheet)) expect(all.has(name), `${name} (${sheet})`).toBe(true);
	});

	it("keeps the checked-in list in step with the sources (run `bun run manifest`)", () => {
		expect(
			readFileSync(join(import.meta.dir, "../../src/lib/theme/public-tokens.ts"), "utf8")
		).toBe(publicTokensModule(tokens));
	});
});
