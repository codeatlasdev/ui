// The one breakpoint scale (#916, #1687). TypeScript reads it here; styles/breakpoints.css and styles/layout.css are
// generated from it; component CSS writes its widths by hand (CSS cannot import) and `lint:tokens` holds every
// `@media` width to this scale. No imports: the static blocks' script reads it too.

/** Breakpoints of the shared scale (min-width): sm 600, md 900, lg 1200, xl 1536. `base` has no media query. */
export const BREAKPOINTS = { sm: 600, md: 900, lg: 1200, xl: 1536 } as const;
export type Breakpoint = keyof typeof BREAKPOINTS;

/** `(min-width: 900px)` for `md`: from this step up. */
export const mediaUp = (bp: Breakpoint): string => `(min-width: ${BREAKPOINTS[bp]}px)`;

/** `(max-width: 899.98px)` for `md`: below this step; never true together with `mediaUp(bp)`. */
export const mediaBelow = (bp: Breakpoint): string => `(max-width: ${BREAKPOINTS[bp] - 0.02}px)`;
