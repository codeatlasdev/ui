import { code } from "./code.js";
import { imports } from "./imports.js";
import { MEASURED_TOPICS } from "./measured.js";
import { OFF_PAGE } from "./off-page.js";
import { runtime } from "./runtime.js";
import type { RuleTopic } from "./types.js";

/** The rules, grouped by topic in the order the docs page and `rules.md` show them. */
export const TOPICS: readonly RuleTopic[] = [
	...MEASURED_TOPICS.flatMap((t) => (t.id === "states" ? [t, runtime] : [t])),
	code,
	imports,
].map((t) => (OFF_PAGE[t.id] ? { ...t, rules: [...t.rules, ...OFF_PAGE[t.id]] } : t));
