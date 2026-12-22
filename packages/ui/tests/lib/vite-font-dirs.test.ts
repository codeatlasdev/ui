import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { resolveConfig } from "vite";
import { caThemePlugin } from "../../src/lib/integrations/vite.ts";
import { project } from "../_helpers/project";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

// #1886: under Bun's isolated installs (and pnpm's store) a @fontsource package lives outside the project, and Vite's
// dev server answered 403 for its files: the theme's fonts silently fell back in dev.
afterAll(cleanTmp);

/** A project whose @fontsource/inter is a link into a store outside it, like Bun isolated installs. */
function linked(): { root: string; store: string } {
	const root = project({
		"package.json": JSON.stringify({ dependencies: { "@fontsource/inter": "^5", svelte: "^5" } }),
	});
	const store = tmpDir("ca-store-");
	writeFileSync(join(store, "package.json"), "{}");
	mkdirSync(join(root, "node_modules/@fontsource"), { recursive: true });
	symlinkSync(store, join(root, "node_modules/@fontsource/inter"), "dir");
	return { root, store: realpathSync(store) };
}

/** `server.fs.allow` as the dev server gets it: Vite's own resolution with the plugin in it. */
const allowed = async (root: string, command: "serve" | "build", allow?: string[]) =>
	(
		await resolveConfig(
			{
				root,
				configFile: false,
				plugins: [caThemePlugin({}, { audit: false })],
				...(allow ? { server: { fs: { allow } } } : {}),
			},
			command
		)
	).server.fs.allow;

describe("caThemePlugin serves font packages installed outside the project (#1886)", () => {
	it("dev: adds the font package's real directory to Vite's own default (#2210)", async () => {
		const { root, store } = linked();
		const allow = await allowed(root, "serve");
		expect(allow).toContain(store.replaceAll("\\", "/"));
		expect(allow.some((d) => realpathSync(root).startsWith(realpathSync(d)))).toBe(true);
	});

	it("dev: keeps the list the app wrote", async () => {
		const { root, store } = linked();
		const allow = await allowed(root, "serve", [root]);
		expect(allow).toContain(store.replaceAll("\\", "/"));
		expect(allow).toContain(root.replaceAll("\\", "/"));
	});

	it("adds nothing for a build, or when every font package is inside the project", async () => {
		const { root, store } = linked();
		expect(await allowed(root, "build")).not.toContain(store.replaceAll("\\", "/"));
		const plain = project({
			"package.json": JSON.stringify({ dependencies: { "@fontsource/inter": "^5" } }),
			"node_modules/@fontsource/inter/package.json": "{}",
		});
		expect((await allowed(plain, "serve")).filter((d) => d.includes("fontsource"))).toEqual([]);
	});
});
