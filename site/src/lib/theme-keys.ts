// The browser-storage keys of the visitor's own theme, spelled once. Plain constants, no imports: the head boot
// script (`scripts/theme-boot.ts`, loaded by `astro.config.mjs`), the apply/reset module (`lib/apply-site.ts`) and
// the Theme Studio all read these.

/** The record "Apply to site" writes (see `SiteTheme` in `lib/apply-site.ts`); also the id of the `<style>` it fills. */
export const SITE_KEY = "ca-site-studio";

/** Set once the visitor turns "Apply to site" off in the Theme Studio, so the "no" sticks across visits. */
export const SITE_OFF_KEY = "ca-site-studio-off";

/** Prefix of the compiled preview CSS the Theme Studio caches by share code; the boot script replays it. */
export const ISLAND_CACHE_PREFIX = "ca-studio-island:";
