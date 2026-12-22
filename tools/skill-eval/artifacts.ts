// What a run leaves on disk, besides its scores.
import { cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { listFiles } from "./project.ts";

/** The first screen at phone, laptop and desktop: the detectors do not measure taste, a person looks (#2237). */
export function keepShots(from: string, to: string) {
	if (!existsSync(from)) return;
	mkdirSync(to, { recursive: true });
	for (const f of listFiles(from))
		if (/-(390|1280|1920)-(light|dark)-top\.png$/.test(f)) cpSync(join(from, f), join(to, f));
}

/** Every session file under a Codex home, joined. */
export function readRollouts(dir: string): string {
	if (!existsSync(dir)) return "";
	return [...new Bun.Glob("**/*.jsonl").scanSync(dir)]
		.map((f) => readFileSync(join(dir, f), "utf8"))
		.join("\n");
}
