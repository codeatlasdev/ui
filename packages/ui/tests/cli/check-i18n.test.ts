import { afterAll, describe, expect, it } from "bun:test";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import { check } from "../../src/cli/check/command.ts";
import { project } from "../_helpers/project";
import { cleanTmp } from "../_helpers/tmp";

afterAll(cleanTmp);

// #2797: a new app got 25 `i18n-literal` errors for ordinary English text.
const catalog = buildCatalog({
	manifest: { components: [], exports: [] },
	parts: { components: [] },
	packageExports: ["."],
});
const STOCK = 'export const m = {\n\tappTitle: "My app",\n} as const;\n';
const run = async (files: Record<string, string>) => {
	const cwd = project({
		"package.json": "{}",
		"src/a.svelte": "<p>Members of the team</p>\n",
		...files,
	});
	let out = "";
	let err = "";
	const code = await check(
		{ targets: [], changed: false },
		{ cwd, catalog: () => catalog, out: (t) => (out += t), err: (t) => (err += t) }
	);
	return { code, out, err };
};

describe("i18n-literal waits for the app to translate (#2797)", () => {
	it("is quiet on an app with no messages, init's own included, and says how to turn it on", async () => {
		for (const files of [{}, { "src/lib/messages.ts": STOCK }] as Record<string, string>[]) {
			const r = await run(files);
			expect([r.code, r.out]).toEqual([0, "✓ pass"]);
			expect(r.err).toContain('"rules": { "i18n-literal": "on" }');
		}
	});

	it("reports once the app shows that it translates, or asks for the rule", async () => {
		const apps: Record<string, string>[] = [
			{ "src/lib/messages.ts": STOCK.replace("\n}", '\n\tsave: "Save",\n}') },
			{ "messages/pt-br.json": "{}" },
			{ "src/lib/boot.ts": 'setLocale("pt-BR");\n' },
			{ "package.json": '{"dependencies":{"@inlang/paraglide-js":"^2.0.0"}}' },
			{ "ui-guard.config.json": '{"rules":{"i18n-literal":"on"}}' },
		];
		for (const files of apps) {
			const r = await run(files);
			expect([files, r.code]).toEqual([files, 2]);
			expect(r.out).toContain("i18n-literal");
		}
	});
});
