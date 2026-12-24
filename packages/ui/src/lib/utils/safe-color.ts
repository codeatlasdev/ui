import { DEV } from "esm-env";
import { devWarn } from "./dev-warn.js";

/**
 * What no CSS colour has and a way out of one declaration needs: `;` and braces, quotes and escapes,
 * comments, and the functions that load a URL.
 */
const BREAKS_OUT = /[;{}<>"'\\[\]]|\/\*|(?:url|image(-set)?|cross-fade|element|paint|src)\s*\(/i;

/** `color` as written, or `undefined` (with a development warning naming `where`) when it is more than one. */
export function safeColor(color: string | null | undefined, where: string): string | undefined {
	if (color == null) return;
	const value = `${color}`;
	let depth = 0;
	for (const c of value) if ((depth += c === "(" ? 1 : c === ")" ? -1 : 0) < 0) break;
	if (!depth && !BREAKS_OUT.test(value)) return value;
	if (DEV) devWarn(`c:${where}`, `${where}: unsafe colour ${value}`);
}
