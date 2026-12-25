# Critique a screen

Two modes. Say which one you are in before you start; the user's words decide.

| Mode | The user says | You do | You never |
|---|---|---|---|
| **review** | "review", "what is wrong", "audit" | Report findings. Change no file. | Edit, restyle or "fix while I am here" |
| **refine** | "fix", "improve", "make it better" | Fix only what a finding names, then check again | Add a layout, a section, a file or a feature no finding asks for |

Review that turns into a rewrite is the commonest failure. If a fix is tempting in review mode, write it as the finding's change and stop.

## 1. Render first

Critique the screen people see, not the source. Run `audit_screen` on the route (CLI: `codeatlas-ui audit`) and `check_svelte` on the files. A page that did not render is reported as that, with the error, and nothing else is judged. No browser: say so, and mark every finding that needs a render as unconfirmed.

## 2. Detectors decide, you explain

Whether a defect exists is decided by the checker, not by how the screen looks to you: models are close to chance at spotting layout defects by sight. Every finding `audit_screen` returns is real until shown otherwise; you add the file and line, and the fix from [rules.md](../references/rules.md) in this screen's terms.

What the detectors cannot see (is the most important thing the most prominent, does the copy say what to do, is a state missing) you may raise, only through the proof gate.

## 3. The proof gate

A finding of your own is kept only when all three are written down:

| Proof | It is | Example |
|---|---|---|
| **Rule** | A registry id from [rules.md](../references/rules.md), or a contract this screen states (its brief, its `Screen` kind) | `empty-state-present` |
| **Measured value** | What the page or the code shows, quoted: a number, a selector, a `file:line` | `AppList` at `routes/deals/+page.svelte:42` has no `empty` snippet; 0 rows renders a blank table |
| **One change** | The single edit that fixes it, with the library piece | add `{#snippet empty()}<EmptyState title="No deals yet" />{/snippet}` |

Missing a proof: drop the finding, or ask the question it was. "Feels cluttered", "could be bolder", "I would prefer" are candidates, not findings. Colour and shape preferences are theme, which the person configures. But "nothing dominates", "it could be any product" and "the next step is not visible" are not taste: report them under **Picture**, with the statement of [design](./design.md) step 6 that got a NO and the place that shows it.

## 4. Rank by what it costs the person

1. **Blocks or misleads**: cannot finish the task, loses data, says something false, hides the primary action.
2. **Slows**: extra steps, a state with no way out, text cut off, a target that is hard to hit.
3. **Looks careless**: misaligned, inconsistent spacing, a raw id as a title.

Within a rank, `error` rules before `warn`. Report the blocks first; do not bury them under careless ones.

## 5. Report

One line per finding, no preamble:

```
[blocks]  empty-state-present  routes/deals/+page.svelte:42  AppList renders a blank table at 0 rows. Add an empty snippet with EmptyState and the create action.
[slows]   target-size-coarse   .toolbar button (28 px at 390 px wide)  IconButton at its own size; remove the app CSS that shrinks it.
```

Clean: `✓ pass: 0 findings at 320, 360, 390, 768, 1280, 1920, light and dark`. Then **Made / Decisions / Checked / Left open** as in [build-screen](./build-screen.md), where **Made** says "reviewed, no file changed" in review mode.

## 6. Refine

Fix in the order of the ranking. After each round run `check_svelte` and `audit_screen` again with the same widths. Keep a revision only if it has fewer findings and none new; else revert it. At most 3 rounds; then report what is left under **Left open**, with each rule id.
