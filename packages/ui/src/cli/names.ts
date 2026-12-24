// Matching a name as people write it, for the MCP tools and the commands alike: no dependency, so the CLI loads it.
import { nearest } from "./check/nearest.ts";

/** Case-insensitive match that also forgives `-`, `_` and spaces ("app list" finds AppList). */
export const squash = (s: string) => s.toLowerCase().replace(/[\s_-]/g, "");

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
