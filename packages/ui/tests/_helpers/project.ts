import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpDir } from "./tmp";

/** A temporary project with `files` (path → content), cleaned by `cleanTmp`. */
export function project(files: Record<string, string>, prefix = "ca-proj-"): string {
	const root = tmpDir(prefix);
	for (const [path, content] of Object.entries(files)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), content);
	}
	return root;
}
