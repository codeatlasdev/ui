# ADR 0004: Agent experience: rules with sources, external verification, process skills, screens by intent

Status: accepted (2026-12-01). Epic #1578, milestone 5.0.0.

## Context

What consumers of the library hit, measured on 2026-12-01 from their `ca-ui-workaround(#n)` markers (6 apps, 5 products: a CRM back office and portal, a field-sales CRM, a public-services web app and its docs, a chat app, a desktop IDE):

- 310 markers carry an issue number; **310 of 310 issues are closed** (147 of them between 2026-11-29 and 2026-12-01). The apps wrote 310 workarounds for gaps the library has since closed, and kept writing them while the agents building those apps had no way to know.
- Each fix arrived one bug at a time, after a person reviewed a screen on a real phone (#1084, #1085, Discussion #1231). The library ships 18 DOM detectors (`./testing/detectors`) and an audit harness (`defineAudit`), but an agent writing a screen never runs them: all 24 tools of `ca-ui-mcp` are read-only lookups, and nothing renders or audits what the agent produced.
- The `codeatlas-ui` skill is a component catalogue plus prohibitions (SKILL.md 18.9 KB) with a 1.09 MB `API.md` beside it. It has no procedure for building a screen, no definition of done and no self-review.

What the evidence says about agents building interfaces (sources opened and quoted in `site/src/data/evidence/references.json` as they are added; summary here):

| Finding | Source | Kind |
|---|---|---|
| Multimodal models detect layout defects poorly: issue-detection accuracy 0.2714 on average across 9 models | DesignBench, arXiv:2506.06251 | preprint |
| General-purpose MLLMs are near chance at "which UI is better" (GPT-4V 51.58%); a small trained scorer reaches 75.12% | UIClip, arXiv:2404.12500 | preprint |
| Feeding a checker's report back fixes most simple violations (70% in W4A 2024; contrast issues −53% in FeedA11y); complex ARIA stays hard | DOI 10.1145/3677846.3677854; arXiv:2503.15885 | peer-reviewed; preprint |
| Repair is bottlenecked by the quality of the feedback; models fail to self-correct without external signals | arXiv:2306.09896 (ICLR 2024); arXiv:2310.01798 (ICLR 2024) | peer-reviewed |
| 68% of generated pages have a compatibility issue, almost all across devices (viewport meta, no wrapping) | WebCompat, arXiv:2608.12518 | preprint |
| Refinement gains saturate at 3–5 rounds; revisions can get worse unless only improving ones are kept | UI2Code^N arXiv:2511.08195; ReLook arXiv:2510.11498; Duan et al. CHI 2024 DOI 10.1145/3613904.3642782 | preprint; peer-reviewed |
| For rarely seen APIs, 38.58% of calls are valid; documentation retrieval and checking names against an index raise it | CloudAPIBench, arXiv:2407.09726 (ICSE-SEIP 2025) | peer-reviewed |
| 76% of design violations in generated projects sit in how components are used | DesignRepair, DOI 10.1109/ICSE55347.2025.00109 | peer-reviewed |
| Designers agree on pairwise preference at Krippendorff's α = 0.25 | DesignPref, arXiv:2511.20513 | preprint |
| The guidance form must match the failure: recipes for shape, prohibitions only for discipline; test skills against a no-skill baseline | obra/superpowers `writing-skills`; Anthropic skill-creator | practice |

## Decision

### 1. One registry of rules is the source of every check, message and instruction (#1579)

```ts
interface Rule {
	id: string; // kebab-case, stable; a detector or lint id when one checks it
	title: string;
	check: string; // one testable sentence
	why: string; // the reason, in the user's terms
	fix: string; // the library component, prop or token that fixes it
	strength: "standard" | "guideline" | "empirical" | "practice" | "heuristic";
	sources: string[]; // ids in references.json, verified at `claim-read`; empty only for `heuristic`
	severity: "error" | "warn";
	checkable: "dom" | "static" | "vision" | "human";
	detector?: DetectorName;
	lint?: string;
	scope?: string; // when it applies ("coarse pointer", "body text", ...)
}
```

The rules of what `check` alone reads in a screen's source ship as `@codeatlasdev/ui/rules/source`, so a bundle that explains a rendered page does not carry them; `src/lib/rules/all.ts` joins the two, and it is what `check`, the MCP server, the generated docs and `rules.json` read. It is still one registry.

Lint messages, detector findings, the design-language docs page, the skills' `rules.md` and `rules.json` are generated from it. A source's kind caps the strength (`checkReferences`): a standard is `standard`, a platform guide is `guideline`, a study is `empirical` with its scope. No rule cites a secondary source as evidence (Laws of UX is a pointer to primaries, never the source).

### 2. Detectors decide; the model fixes (#1580, #1581)

Whether a defect exists is decided by a deterministic check, never by a model's judgement of a screenshot. Every check returns the same shape:

```ts
interface Finding {
	rule: string; // Rule.id
	severity: "error" | "warn";
	check: string; why: string; fix: string; // from the registry, filled in with the measured values
	selector?: string; rect?: DOMRectInit;
	source?: { file: string; line: number; column: number }; // dev builds, from the element's __svelte_meta
	viewport?: { width: number; height: number }; scheme?: "light" | "dark";
	owner?: "app" | "library" | "unknown"; // where the defect lives
	new?: boolean; // against a baseline
}
```

Detectors that know the components are the library's advantage over generic skills: hand-written markup that re-implements a component, a component used against its contract, app CSS that changes a part outside its public API, each answered with the component, prop or token that removes it, and attributed to the app or the library.

### 3. Render before judging, at several widths (#1582, #1583, #1584)

`codeatlas-ui audit`, MCP `audit_screen` and the dev overlay run the same detectors on the rendered page at 320 (reflow only), 360, 390, 768, 1280 and 1920 px, light and dark, scrolled to the end. A page that did not render is reported as such (exit 1) and never critiqued. Static checks (`check_svelte`, `codeatlas-ui check`) answer in milliseconds without a browser: unknown components and props against the manifest, with the nearest real name.

### 4. The loop is short and only keeps improvements

Order: compile and render gate → findings → fix only what a finding names → re-check. A revision is kept only when it has fewer findings and breaks no new rule. At most 3 rounds, then report what is left. Models write free-form critique only through a proof gate (the rule it breaks, the value it measured, the one change that fixes it).

### 5. Skills are a process, tested like code (#1585, #1586, #1587, #1596)

One short router skill (≤ 250 lines, a "Use when" description ≤ 220 characters) leads to playbooks: build a screen, critique, polish, states. Recipes and required fields for shape problems; prohibitions with a stated alternative only for discipline problems. References are generated from the registry and the manifest, one file per component instead of one `API.md`. Every change to a skill runs the RED/GREEN evaluation: the same tasks with and without the skill, at least 2 models and 5 repetitions, scored by detector findings and by seeded defects found and invented. Agent integrations (Claude Code, Codex, omp, Cursor, Gemini) are thin adapters over the same skills, MCP and checks.

### 6. Screens are declared by intent (#1588, #1589, #1590, #1591)

`Screen` takes the kind of screen, the entity, the actions (one primary; secondary by container width; destructive behind a confirmation) and the resources; recipes decide width, panes per breakpoint, navigation, mobile order, scroll, skeletons and states. A collection without an empty state warns in dev; skeletons take the final shape; fixed bars register their height so nothing sits under them. The App* layouts stay public as the building blocks.

### 7. Design language: Material 3 and Apple HIG, reconciled with WCAG 2.2

Where the sources disagree, the rule is:

| Topic | Rule |
|---|---|
| Target size | fail under 24×24 CSS px (WCAG 2.5.8, circle method); warn under 44 px on a coarse pointer (HIG 44 pt, M3 48 dp) |
| Line length | warn outside 45–75 characters per line, fail above 80 (Dyson & Haselgrove 2001, n=36, 55 cpl best; WCAG 1.4.8) |
| Contrast | WCAG 2 ratios gate in both schemes; APCA is reported, never gates (WCAG 3 has no algorithm yet) |
| Motion | durations and easings only from tokens; exits shorter than entrances; under reduced motion, opacity only |
| Layout | decided by available width, never by device; panes and navigation change with width, the set of actions does not (HIG "don't change functionality"; M3 breakpoints) |
| Actions | at most one or two prominent buttons per view; the primary is never destructive (HIG Buttons) |
| Feedback | response under 100 ms; no spinner under about 1 s; progress beyond that; an estimate beyond 10 s (Miller 1968; Card et al. 1991, via NN/g) |

Not codified: the "Z-pattern" (no primary source), clarity/deference/depth as current Apple doctrine (archived 2020 HIG only), "400 ms" attributed to Doherty (not in the 1982 text), Hick's law as a reason to cut options (it covers equally likely choices in reaction tasks). Taste is configuration (theme, style, density), not a detector verdict: designers agree at α = 0.25.

## Consequences

- A new detector or lint rule cannot land without its registry entry; a registry entry cannot cite an unverified source.
- Skills change only with a measured evaluation; the measurement is what a reviewer reads, not the prose.
- The verification tools need a browser for rendered checks: Playwright is an optional peer, used only by `audit`, `audit_screen` and the overlay's endpoint; the static checks have no browser dependency.
- `Screen` adds a layer, not a replacement: apps move screen by screen.
