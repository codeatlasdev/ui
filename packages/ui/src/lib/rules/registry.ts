import { code } from "./code.js";
import { imports } from "./imports.js";
import { MEASURED_TOPICS } from "./measured.js";
import type { RuleTopic } from "./types.js";

/** The rules, grouped by topic in the order the docs page and `rules.md` show them. */
export const TOPICS: readonly RuleTopic[] = [...MEASURED_TOPICS, code, imports];
