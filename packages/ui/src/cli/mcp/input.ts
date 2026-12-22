/** What every ca-ui-mcp tool does with its input (#2184): refuse an argument it lacks, name the nearest real name. */
import { z } from "zod";
import { nearest } from "../check/nearest.ts";

/** Case-insensitive match that also forgives `-`, `_` and spaces ("app list" finds AppList). */
export const squash = (s: string) => s.toLowerCase().replace(/[\s_-]/g, "");

/** A tool's `inputSchema`. Strict: a dropped argument would answer a question the agent did not ask. */
export const args = <S extends z.ZodRawShape>(shape: S) =>
	z.strictObject(shape, {
		error: (issue) =>
			issue.code === "unrecognized_keys"
				? `unknown argument ${issue.keys.map((k: string) => `"${k}"`).join(", ")}. This tool takes: ${Object.keys(shape).join(", ") || "none"}`
				: undefined,
	});

/**
 * ` Did you mean: Button, IconButton?`: the names that contain `name`, then the ones a typo away, each as `label`
 * writes it. Empty when none.
 */
export function didYouMean(
	name: string,
	names: readonly string[],
	label = (real: string) => real
): string {
	const part = squash(name);
	const near = [...names.filter((n) => squash(n).includes(part)), ...nearest(name, names)];
	const shown = [...new Set(near.map(label))].slice(0, 8);
	return shown.length ? ` Did you mean: ${shown.join(", ")}?` : "";
}

/** The catalog id in `12`, `012`, `#012` or `#5000`; undefined for anything else. */
export const demoId = (raw: string): string | undefined =>
	raw.match(/^#?(\d{1,4})$/)?.[1]?.padStart(3, "0");
