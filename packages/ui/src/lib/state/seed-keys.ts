// What `seed.svelte.ts` (the page) and `seededHead` (the document head) must agree on. No runes, no DOM.

/** The `<html>` attribute that says the session was seeded from this device. */
export const SEEDED_ATTRIBUTE = "data-ca-seeded";
/** Device key of who was signed in last: `{ u, at }`. */
export const SESSION_KEY = "ca:session";
/** How long a remembered session and a cached value count as fresh: 24 hours. */
export const SEED_MAX_AGE = 24 * 60 * 60 * 1000;
/** Prefix of the `MessageComposer` drafts: `endSession()` removes them. */
export const CHAT_DRAFT_PREFIX = "ca-ui.draft.";
/** Prefix of the step-form drafts (`<prefix>:<scope>:<key>`): `endSession()` removes them. */
export const STEP_DRAFT_PREFIX = "ca-step-form";
