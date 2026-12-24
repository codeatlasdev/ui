import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { built as distBuilt, DIST } from "../_helpers/dist.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

// The built bin, not the function: the file walk (`collect`) lives in the CLI entry. Needs `bun run build`.
const bin = join(DIST, "bin/codeatlas-ui.js");
const built = distBuilt("bin/codeatlas-ui.js");

function app(files: Record<string, string>) {
	const dir = tmpDir("ca-mig-cli-");
	// `migrate` loads the project's typescript: borrow the repo's. A junction on Windows (a symlink
	// needs a privilege there); the type is ignored elsewhere.
	symlinkSync(
		join(import.meta.dir, "../../../node_modules"),
		join(dir, "node_modules"),
		"junction"
	);
	for (const [p, c] of Object.entries(files)) {
		mkdirSync(join(dir, p, ".."), { recursive: true });
		writeFileSync(join(dir, p), c);
	}
	return dir;
}

const run = (dir: string, ...args: string[]) => {
	const r = Bun.spawnSync(["node", bin, "migrate", ...args], { cwd: dir });
	return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
};

// Each case starts `node` on the built bin (~150 ms idle). Under the land gate's validate (build and type checks
// beside the unit run) a start took seconds, past bun's 5 s default (#1598).
const SPAWN = 20_000;

describe.skipIf(!built)("codeatlas-ui migrate --from --to (#382, built bin)", () => {
	const files = {
		"src/app.css": ".selectable { user-select: text }\n.ca-overlay { padding: 0 }\n",
		"src/page.svelte": `<script lang="ts">\n\timport { Grid } from "@codeatlasdev/ui";\n</script>\n<Grid cols="2fr 1fr">x</Grid>\n<div class="selectable">x</div>\n`,
	};

	it(
		"walks .css files: .selectable is renamed, and a 1 -> 4 run locates .ca-overlay",
		() => {
			const dir = app(files);
			const r = run(dir, "--from", "1", "--to", "4", "--write", "src");
			expect(readFileSync(join(dir, "src/app.css"), "utf8")).toContain(".ca-selectable {");
			expect(r.out).toContain("v2-modal-overlay-dialog (1):");
			expect(r.out).toContain("    src/app.css:2");
			expect(r.code).toBe(0);
		},
		SPAWN
	);

	it(
		"--strict exits 1 while something is left",
		() => {
			expect(run(app(files), "--from", "2", "--to", "4", "--strict", "src").code).toBe(1);
		},
		SPAWN
	);

	it(
		"--report json is one parseable document",
		() => {
			const r = run(app(files), "--from", "2", "--to", "4", "--report", "json", "src");
			expect(JSON.parse(r.out).to).toBe(4);
		},
		SPAWN
	);

	it(
		"rejects a --from that is not a number and a --report it does not know",
		() => {
			const dir = app(files);
			// One start per case: the same result answers the exit code and the message.
			const from = run(dir, "--from", "two");
			expect(from.code).toBe(1);
			expect(from.err).toContain("--from must be a version such as");
			expect(run(dir, "--from", "4", "--report", "xml").err).toContain(
				"--report must be json or md"
			);
		},
		SPAWN
	);
});
