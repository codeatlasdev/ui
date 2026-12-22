/**
 * `bun run test`: every unit, DOM and server-render test, each layer with the flags it needs.
 */
import { existsSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { helpOnly } from "../lib/cli.ts";
import { die } from "../lib/proc.ts";
import { LAYERS, type Layer, layerArgs, plan, splitArgs } from "./layers.ts";

const ROOT = join(import.meta.dir, "../..");
const argv =
	helpOnly(`usage: bun run test                        every unit, DOM and server-render test
       bun run test <file|folder|part>…    only the matching files (a *.slow.ts or *.e2e.ts by its full path)
       bun run test Dialog -t "Escape"     flags of \`bun test\` go through
       bun run test --layer=dom            one layer: ${LAYERS.map((l) => l.name).join(", ")}`);
const only = argv.find((a) => a.startsWith("--layer="))?.slice("--layer=".length);
const { flags, targets } = splitArgs(argv.filter((a) => !a.startsWith("--layer=")));

const layers = only ? LAYERS.filter((l) => l.name === only) : LAYERS;
if (!layers.length)
	die(`test: no layer "${only}". Layers: ${LAYERS.map((l) => l.name).join(", ")}.`);

let runs: { layer: Layer; files?: string[] }[] = layers.map((layer) => ({ layer }));
if (targets.length) {
	const found = plan(targets, ROOT);
	if (found.unmatched.length) {
		// A source file is the usual slip: its tests are the ones beside it.
		const source = found.unmatched.find((t) => existsSync(t) && statSync(t).isFile());
		const hint = source ? relative(ROOT, dirname(source)).replaceAll("\\", "/") : "Dialog";
		die(
			`test: no test file matches ${found.unmatched.map((t) => `"${t}"`).join(", ")}.\nName a test file, a folder, or part of a path: bun run test ${hint}`
		);
	}
	runs = found.runs.filter((r) => layers.includes(r.layer));
	if (!runs.length) die(`test: nothing in the "${only}" layer matches ${targets.join(", ")}.`);
}

/** Runs one layer; `buffered` keeps the output of layers that run side by side from mixing. */
async function start({ layer, files }: (typeof runs)[number], buffered: boolean) {
	const proc = Bun.spawn(
		["bun", join(ROOT, "scripts/test/unit-tests.ts"), ...layerArgs(layer, flags, files)],
		{
			cwd: join(ROOT, layer.cwd),
			stdio: buffered ? ["ignore", "pipe", "pipe"] : ["inherit", "inherit", "inherit"],
			env: buffered && process.stdout.isTTY ? { ...process.env, FORCE_COLOR: "1" } : process.env,
		}
	);
	if (buffered) {
		const [out, err] = await Promise.all([
			new Response(proc.stdout as ReadableStream).text(),
			new Response(proc.stderr as ReadableStream).text(),
		]);
		const text = `${out}${err}`;
		const plain = Bun.stripANSI(err);
		const empty = plain.includes("matched 0 tests");
		const summary = /^ *\d+ pass$/m.exec(plain)?.[0].trim() ?? "";
		const time = /\[[\d.]+m?s\]$/m.exec(plain)?.[0] ?? "";
		// A layer that passed is one line: what a test logs on purpose would bury the one that failed.
		console.log(
			(await proc.exited) === 0
				? `✓ ${layer.name}  ${summary} ${time}`.trimEnd()
				: empty
					? `- ${layer.name}  no test matches the name`
					: `── ${layer.name} ──\n${text.trim()}\n`
		);
		return { name: layer.name, code: proc.exitCode ?? 1, empty };
	}
	return { name: layer.name, code: await proc.exited, empty: false };
}

const results = await Promise.all(runs.map((r) => start(r, runs.length > 1)));
// `-t` may match in one layer only; matching in none is a failure.
const none = results.every((r) => r.empty);
const failed = results.filter((r) => r.code !== 0 && (none || !r.empty)).map((r) => r.name);
if (results.length > 1 && failed.length && !none)
	console.log(
		`test: ${failed.join(", ")} failed. Rerun one file: bun run test <file>, or one layer: bun run test --layer=${failed[0]}`
	);
process.exit(failed.length ? 1 : 0);
