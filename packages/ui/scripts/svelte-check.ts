/**
 * `bun run check`: svelte-check (`--tsgo`) on the package. Its shadows of the .svelte files live in
 * .svelte-kit/.svelte-check, and it never deletes the shadow of a removed file, which it then keeps type-checking: a
 * long-lived checkout failed on files that no longer exist (#1978). The directory goes first; a run is 4.5 s with or
 * without it.
 */
import { rmSync } from "node:fs";
import { delimiter, join } from "node:path";
import { cli } from "../../../scripts/lib/cli.ts";

cli({ usage: "usage: bun run check:svelte   svelte-check on the package; warnings fail" });

const PKG = join(import.meta.dir, "..");
rmSync(join(PKG, ".svelte-kit/.svelte-check"), { recursive: true, force: true });
// The package binary, resolved as `bun run` does, so the script also works run directly.
const bins = [join(PKG, "node_modules/.bin"), join(PKG, "../../node_modules/.bin")].join(delimiter);
const r = Bun.spawnSync(
	[
		"svelte-check",
		"--tsconfig",
		"./tsconfig.json",
		"--fail-on-warnings",
		"--tsgo",
		// Svelte 5.62 prefers `{const x = …}`, which needs 5.56; the package supports ^5.33 until 6.0 (#1914).
		"--compiler-warnings",
		"const_tag_deprecated:ignore",
	],
	{
		cwd: PKG,
		stdio: ["inherit", "inherit", "inherit"],
		env: { ...process.env, PATH: [bins, process.env.PATH].join(delimiter) },
	}
);
process.exit(r.exitCode ?? 1);
