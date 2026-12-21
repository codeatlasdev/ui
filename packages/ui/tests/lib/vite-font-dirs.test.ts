import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ConfigEnv, UserConfig } from "vite";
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

const config = async (root: string, command: ConfigEnv["command"]) => {
	const hook = caThemePlugin({}, { audit: false }).config as (
		c: UserConfig,
		e: ConfigEnv
	) => Promise<UserConfig> | UserConfig;
	return hook({ root }, { command, mode: command === "serve" ? "development" : "production" });
};

describe("caThemePlugin serves font packages installed outside the project (#1886)", () => {
	it("allows the font package's real directory, and keeps the workspace root", async () => {
		const { root, store } = linked();
		const allow = (await config(root, "serve")).server?.fs?.allow ?? [];
		expect(allow).toContain(store);
		expect(allow.some((d) => realpathSync(root).startsWith(realpathSync(d)))).toBe(true);
	});

	it("adds nothing for a build, or when every font package is inside the project", async () => {
		expect((await config(linked().root, "build")).server).toBeUndefined();
		const plain = project({
			"package.json": JSON.stringify({ dependencies: { "@fontsource/inter": "^5" } }),
			"node_modules/@fontsource/inter/package.json": "{}",
		});
		expect((await config(plain, "serve")).server).toBeUndefined();
	});
});
