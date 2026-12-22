import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { COMMAND_NAMES } from "../../src/cli/main/run.ts";

// #2171: `init --write --help` wrote files and `lint --ruls px` said clean. Every command answers --help and refuses
// an option it does not have before it touches the project.
const BIN = join(import.meta.dir, "../../bin/codeatlas-ui.ts");
const app = mkdtempSync(join(tmpdir(), "ca-cli-contract-"));
afterAll(() => rmSync(app, { recursive: true, force: true }));
mkdirSync(join(app, "src"));
writeFileSync(
	join(app, "package.json"),
	JSON.stringify({ dependencies: { "@codeatlasdev/ui": "5.0.0", svelte: "5.61.1", vite: "8.4.4" } })
);
writeFileSync(join(app, "src/App.svelte"), '<p style="color:#f00">x</p>\n');

const tree = () => readdirSync(app, { recursive: true }).map(String).sort();
const before = tree();
const cli = (...args: string[]) => {
	const r = Bun.spawnSync([process.execPath, BIN, ...args], { cwd: app });
	return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
};

describe("every codeatlas-ui command answers --help and refuses what it does not know (#2171)", () => {
	for (const name of COMMAND_NAMES)
		it(
			name,
			() => {
				const help = cli(name, "--write", "--help");
				expect(help.out).toStartWith(`codeatlas-ui ${name}`);
				expect(help.code).toBe(0);
				const wrong = cli(name, "--no-such-option");
				expect(wrong.err).toContain(`${name}: unknown option --no-such-option`);
				expect(wrong.out).toBe("");
				expect(wrong.code).toBe(1);
				expect(tree()).toEqual(before);
			},
			20_000
		);

	it("an unknown command says so, with the nearest one", () => {
		const r = cli("chekc");
		expect(r.err).toContain('unknown command "chekc". Did you mean check?');
		expect(r.code).toBe(1);
		expect(cli("toString").code).toBe(1);
	});

	it("a path that does not exist is not a pass", () => {
		for (const name of ["lint", "migrate", "migrate-react", "workarounds"]) {
			const r = cli(name, "nope");
			expect(r.err).toContain(`${name}: nope does not exist`);
			expect(r.code).toBe(1);
		}
		expect(cli("lint").out).toContain("src/App.svelte:1 inline-style");
	});
});
