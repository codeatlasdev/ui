# Polish a screen

A screen can pass every check and still look made in a hurry. Polish is the care that finishes it. Run it **after** the definition of done holds ([SKILL.md](../SKILL.md#start-here)), on a screen that already works: it adds no feature and no section, and it changes only what a line below names.

The same care, with before and after code: https://ui.codeatlas.com.br/docs/getting-started/finish/

## Order

Each step ends when its line is true on the screen at 390 and 1280 px, in light and dark.

1. **One primary.** A single prominent button per view; the rest are `outlined` or `ghost`; the primary is never destructive. On a `Screen` this is `primary`, and the checker counts.
2. **The record has a name.** A title is the human name; the id is metadata beside it (`entity.id`). A chip is a fact (`status`), not a button.
3. **Labels meet their fields.** Fields in a `FormSection` take its `layout` (`grid`, `list`, `stack`) instead of a `Stack` around them; labels, fields and help text share one left edge; a field is at least 16 px on a phone.
4. **Space comes from the scale.** Gaps are steps (`gap="4"`) or `var(--ca-space-N)`. The same kind of thing has the same space everywhere on the page, and the page gutter is applied once.
5. **Numbers do not jiggle.** A figure that changes, a counter or a column of money uses `<Text role="num">`; amounts align on the decimal; units are in the label, not repeated in every cell.
6. **Text that does not fit is handled.** Long names wrap or truncate with the full text reachable (`ClampedText`, a tooltip); body text runs 45 to 75 characters a line; no wall of text without a heading.
7. **Copy says what to do.** Buttons are verb and object ("Send proposal"); an error says what happened, what to do and who does it; the empty state names the first action. Rules for the words: the `codeatlas-writing` skill.
8. **Motion is tokens.** Durations and easings come from `--ca-duration-*` and `--ca-ease-*`; an exit is shorter than its entrance; under reduced motion only opacity moves; nothing animates on an action done many times a day.
9. **Focus and touch.** Every tab stop has a visible ring; targets are 44 px under `(pointer: coarse)` (do not write an override); a fixed bar clears the safe area.
10. **Both schemes, both locales.** Read the screen in dark, then in pt-BR and in en with the longest strings ([states](./states.md)).

## Then

Run `check_svelte` and `audit_screen` again: polish must not add a finding. Keep the revision only if it has fewer findings and none new; at most 3 rounds ([critique](./critique.md) step 6). Close with **Made / Decisions / Checked / Left open** and put under **Left open** every step above that you left, with its reason.
