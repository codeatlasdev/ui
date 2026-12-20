import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/** Where the full list goes: one file per project in the temp directory, overwritten by each run. */
export function spillTo(cwd: string): (text: string) => string {
	return (text) => {
		const dir = join(tmpdir(), "codeatlas-ui-check");
		mkdirSync(dir, { recursive: true });
		const file = join(
			dir,
			`${createHash("sha1").update(resolve(cwd)).digest("hex").slice(0, 12)}.txt`
		);
		writeFileSync(file, `${text}\n`);
		return file;
	};
}
