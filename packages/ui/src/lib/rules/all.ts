// The whole registry, one list (ADR 0004): `@codeatlasdev/ui/rules` and `./rules/source` joined in this one place.
import { rules as measured, TOPICS as topics } from "./index.js";
import { sourceRules } from "./source.js";
import type { Rule, RuleTopic } from "./types.js";

export const TOPICS: readonly RuleTopic[] = topics.map((t) =>
	t.id === "code" ? { ...t, rules: [...t.rules, ...sourceRules] } : t
);

export const rules: readonly Rule[] = TOPICS.flatMap((t) => t.rules);

const BY_ID = new Map([...measured, ...sourceRules].map((r) => [r.id, r]));

export const getRule = (id: string): Rule | undefined => BY_ID.get(id);
