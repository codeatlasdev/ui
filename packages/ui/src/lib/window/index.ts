// ─── @codeatlasdev/ui/window ─────────────────────────────────────────────────────────────────────
// Native window chrome (#1315): one title row on every OS.

export type { AppMenuCommand } from "./AppMenu.svelte";
export { default as AppMenu } from "./AppMenu.svelte";
export { default as CaptionButtons } from "./CaptionButtons.svelte";
export type {
	CaptionButton,
	CaptionSides,
	WindowChromePlan,
	WindowOS,
	WindowProbe,
} from "./plan.js";
export { parseButtonLayout, windowChrome } from "./plan.js";
export { default as TitleRow } from "./TitleRow.svelte";
