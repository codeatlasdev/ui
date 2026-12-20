import { writeStorage } from "./theme-storage.js";

/**
 * Selector of the runtime-tokens rule. `:root` repeated raises the specificity to 0,3,0, above a brand
 * preset's dark block (`.dark[data-preset]`, 0,2,0), so the tokens win in both schemes without
 * `!important`. Keep this in step with the replay in `theme-script.ts`.
 */
const RUNTIME_TOKENS_SELECTOR = ":root:root:root";

/**
 * `colorScheme.setTokens`: runtime token overrides (e.g. a user-imported editor theme). Written to a single
 * `<style id="ca-runtime-tokens">`, persisted, and replayed by the init script before first paint. Pass `{}`
 * to clear. Only `--ca-*` names are kept, and values that could close the rule are dropped.
 */
export function setRuntimeTokens(vars: Record<string, string>): void {
	const clean = Object.fromEntries(
		Object.entries(vars).filter(([k, v]) => /^--ca-[\w-]+$/.test(k) && !/[{}<;]/.test(v))
	);
	writeStorage("ca-runtime-tokens", clean);
	if (typeof document === "undefined") return;
	let el = document.getElementById("ca-runtime-tokens");
	if (!el) {
		el = document.createElement("style");
		el.id = "ca-runtime-tokens";
		document.head.appendChild(el);
	}
	el.textContent = `${RUNTIME_TOKENS_SELECTOR}{${Object.entries(clean)
		.map(([k, v]) => `${k}:${v};`)
		.join("")}}`;
}
