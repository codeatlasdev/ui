// @codeatlasdev/ui/resource: one async load as state (`createResource`): idle, loading, ready, empty, error;
// aborts the load a reload replaces. No components: Svelte runes only. `<Boundary>` (root) draws it.

export type { Refresh } from "./resource-options.js";
export type { ResourceOptions, ResourceState } from "./resource.svelte.js";
export { createResource, Resource } from "./resource.svelte.js";
