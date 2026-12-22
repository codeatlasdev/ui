// ─── @codeatlasdev/ui/print, where `.svelte` can be imported ──────────────────
// The `svelte` export condition: the label functions plus `PrintViewer`. Plain Node gets `index.js` alone.

export * from "./index.js";
export { default as PrintViewer } from "./PrintViewer.svelte";
