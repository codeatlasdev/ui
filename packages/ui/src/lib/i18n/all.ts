// ─── Full catalog — opt-in ───────────────────────────────────────────────────
//
// Every group at once. Components never import this (they import the groups they read); it backs
// the public `getMessages` / `useT()` (see `use-t.svelte.ts`) and the `Messages` type. Because it names every group, a
// bundle that imports it ships the whole catalog: tree-shaking drops it when unused.

import * as registry from "./groups/index.js";

/** Every group by id. */
export const groups = { ...registry };

// ─── Public full-catalog API ─────────────────────────────────────────────────

import { getGroup, type Locale, type Messages, type MessagesOverride } from "./catalog.js";

const all = Object.values(groups);

/** Messages for a locale, with optional deep overrides. Pure, so safe on the server. */
export function getMessages(id: Locale, override?: MessagesOverride): Messages {
	return Object.fromEntries(all.map((g) => [g.id, getGroup(g, id, override)])) as Messages;
}
