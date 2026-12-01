---
"@codeatlasdev/ui": minor
---

A registry of interface rules (#1579, ADR 0004). `@codeatlasdev/ui/rules` exports `rules`, `TOPICS`, `getRule`, `findingFrom` and `explain`: every rule has an id, a testable check, why, the fix in the library, a strength (`standard`, `guideline`, `empirical`, `practice` or `heuristic`, capped by the kind of its sources), the sources that back it, a severity, what can check it and the detector or lint that does. The same data is `@codeatlasdev/ui/rules.json`, the docs page `/docs/concepts/design-language/` and the skill's `references/rules.md`. Every detector (`DETECTORS`, `auditAlive`, the audit's `cls`, `theme-flash` and focus checks) and every lint rule (`codeatlas-ui lint`, the token lint) has an entry, and a test fails when one is added without it. `explain(finding)` gives a detector's finding its check, why and fix; the detectors' messages now say only what was measured. 24 sources were added to the evidence references.
