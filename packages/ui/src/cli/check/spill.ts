import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Where the full list goes: a file in a new temp folder of this user's own, so nobody can put a link there first. */
export function spillTo(_cwd: string): (text: string) => string {
	return (text) => {
		const file = join(mkdtempSync(join(tmpdir(), "codeatlas-ui-check-")), "findings.txt");
		writeFileSync(file, `${text}\n`);
		return file;
	};
}
