/** What every ca-ui-mcp tool does with its input (#2184): refuse an argument it lacks, name the nearest real name. */
import { z } from "zod";

/** A tool's `inputSchema`. Strict: a dropped argument would answer a question the agent did not ask. */
export const args = <S extends z.ZodRawShape>(shape: S) =>
	z.strictObject(shape, {
		error: (issue) =>
			issue.code === "unrecognized_keys"
				? `unknown argument ${issue.keys.map((k: string) => `"${k}"`).join(", ")}. This tool takes: ${Object.keys(shape).join(", ") || "none"}`
				: undefined,
	});

/** The catalog id in `12`, `012`, `#012` or `#5000`; undefined for anything else. */
export const demoId = (raw: string): string | undefined =>
	raw.match(/^#?(\d{1,4})$/)?.[1]?.padStart(3, "0");
