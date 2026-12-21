/**
 * The migration notes a project has reviewed (#1798): `migrate --ack <id>[,<id>]` records them in
 * `.codeatlas/migrations-ack.json`, and later runs (and `--strict`) leave them out. Commit the file: it is the
 * team's record of what was checked. Ids carry their major (`v5-…`), so one list serves every upgrade.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const ACK_FILE = ".codeatlas/migrations-ack.json";

interface AckFile {
	version: 1;
	acknowledged: string[];
}

/** The acknowledged ids. No file is none; a file that is not one throws, naming it. */
export function readAck(cwd: string): Set<string> {
	const file = join(cwd, ACK_FILE);
	if (!existsSync(file)) return new Set();
	let data: unknown;
	try {
		data = JSON.parse(readFileSync(file, "utf8"));
	} catch {
		data = undefined;
	}
	const ids = (data as Partial<AckFile> | undefined)?.acknowledged;
	if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string"))
		throw new Error(
			`${ACK_FILE} is not { "version": 1, "acknowledged": ["v5-…"] }: fix or delete it`
		);
	return new Set(ids);
}

/** Adds `ids` to the file. Returns the problem (an id the registry does not have) instead of writing. */
export function writeAck(
	cwd: string,
	ids: readonly string[],
	known: ReadonlySet<string>
): string | undefined {
	const unknown = ids.filter((id) => !known.has(id));
	if (unknown.length)
		return `--ack: no migration entry ${unknown.join(", ")} (the ids are in MIGRATION.md and the report, e.g. v5-segmented-sizing-auto)`;
	const all = [...new Set([...readAck(cwd), ...ids])].sort();
	const file = join(cwd, ACK_FILE);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(
		file,
		`${JSON.stringify({ version: 1, acknowledged: all } satisfies AckFile, null, "\t")}\n`
	);
	return undefined;
}
