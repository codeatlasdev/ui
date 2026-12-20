// @codeatlasdev/ui/state: state that survives a reload (versioned, per user, in sync between tabs), state per
// component tree, and instant reopen. No components: Svelte runes only.
// The tools an app builds its own state with. The library's own singletons (colorScheme, layers, toast, …) are
// stores/, re-exported from the package root.

export type { DefineStoreOptions } from "./define-store.svelte.js";
export { defineStore, resetAllStores } from "./define-store.svelte.js";
export type { Persisted, PersistedOptions, PersistedSchema } from "./persisted.svelte.js";
export { clearScope, persisted, setPersistedUser } from "./persisted.svelte.js";
export type { Seed, SeedOptions } from "./seed.svelte.js";
export { createSeed, endSession, restoreUser, startSession } from "./seed.svelte.js";
export { SEED_MAX_AGE, SEEDED_ATTRIBUTE, SESSION_KEY } from "./seed-keys.js";
export { Debounced, Throttled } from "./timed.svelte.js";
