/** The richer fallback, loaded only after a crash. */
export const crashPage = { load: () => import("./CrashPage.svelte") };
