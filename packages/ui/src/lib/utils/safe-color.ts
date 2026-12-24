import { DEV } from "esm-env";
import { devWarn } from "./dev-warn.js";

/**
 * What no CSS colour has and a way out of one declaration needs: `;` and braces, quotes and escapes,
 * comments, and the functions that load a URL.
 */
const BREAKS_OUT = /[;{}<>"'\\[\]]|\/\*|(?:url|image|image-set|cross-fade|element|paint|src)\s*\(/i;

/** `color` as written, or `undefined` (with a development warning naming `where`) when it is more than one. */
export function safeColor(color: string | null | undefined, where: string): string | undefined {
	if (color === null || color === undefined) return undefined;
	const value = String(color);
	let depth = 0;
	for (const c of value) {
		if (c === "(") depth++;
		else if (c === ")" && --depth < 0) break;
	}
	if (depth === 0 && !BREAKS_OUT.test(value)) return value;
	if (DEV)
		devWarn(`color:${where}`, `${where}: dropped a colour that is not one CSS value: ${value}`);
	return undefined;
}
