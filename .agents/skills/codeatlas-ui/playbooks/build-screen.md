# Build a screen

From a brief to a screen that passes its checks. Do the steps in order; each one ends with something you can show. The definition of done is in [SKILL.md](../SKILL.md#start-here).

## 1. Brief

Write the brief in four lines before any code. Every field is required; a missing one is asked once, or assumed and written under **Decisions**.

```
Who:      who uses it, on what device (phone, desktop, both)
Thing:    the entity on screen, by its human name (a deal called "Renewal of Acme Corp", not d1f21275)
Primary:  the one thing the person does here, as verb + object ("Send proposal")
Data:     where it comes from, and what it is when there is nothing
```

Other actions go in two piles now: *secondary* (useful, reversible) and *destructive* (cannot be undone). Neither is primary.

## 2. Kind of screen

| The screen is mainly | Kind | Body |
|---|---|---|
| A collection to scan, search, filter | `list` | `AppList` with `embedded` |
| One thing to create or edit | `form` | `AppForm` with `embedded` |
| Preferences, grouped | `settings` | `AppSettings` with `embedded` |
| One record and what you can do to it | `record` | your content in `Card`s |
| Numbers and charts at a glance | `dashboard` | `KpiGrid`, charts |
| None of these | `custom` | pass `reason`: why no kind fits |

Not sure? `get_recipe` (MCP) lists a complete page for each kind; [page-templates.md](../references/page-templates.md) has the body components.

## 3. Recipe

Declare the screen by what it is; the width, the header, where the actions go and the mobile bar are decided for you.

```svelte
<script lang="ts">
  import { Boundary, EmptyState, Screen } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { Download } from '@lucide/svelte';

  const deal = createResource((signal) => fetch(`/api/deals/${id}`, { signal }).then((r) => r.json()));
</script>

<Screen
  kind="record"
  entity={{ title: deal.data?.name ?? '', id: deal.data?.shortId, type: 'Deal' }}
  primary={{ id: 'send', label: 'Send proposal', run: send }}
  secondary={[{ id: 'export', label: 'Export', icon: Download, run: exportDeal }]}
  destructive={[{ id: 'delete', label: 'Delete deal', run: remove, confirm: 'Delete this deal?' }]}
  status={[{ tone: 'warning', label: 'Overdue invoice' }]}
>
  <Boundary resource={deal} shape="record:4">
    {#snippet children(d)}<DealDetails {d} />{/snippet}
  </Boundary>
</Screen>
```

- One primary. A filled button in the body is a second one; make it `outlined` or `ghost`.
- An `icon` on every secondary: a phone shows the icon alone, beside the title in the shell's bar, never a row for one button. Without `Screen`, `PageShell barActions` does it.
- `confirm` on every destructive action. The title is a human name; the id is `entity.id`.
- Data that loads goes through `createResource` and `Boundary`, which draws loading, ready, empty and error. A collection needs an `empty` snippet.
- Props you have not used before: `get_component("Screen")`, never from memory.

## 4. Give it life

The direction comes from [design](./design.md) steps 1 to 3. This step finds the library pieces for it.

A screen can pass every check and still be gray boxes with text. Answer these three in your reply, with the piece that draws each answer, before you write markup:

1. **What are the kinds here, and which colour is each?** Modules, channels, roles, document types. One list for the whole app, in one file, and every screen reads it:
   ```ts
   // src/lib/tones.ts
   import { catTones } from '@codeatlasdev/ui';
   export const tone = catTones(['orders', 'products', 'customers', 'pix', 'card', 'boleto']);
   ```
   The module's `tone` goes on its `NavModule` and, with its `icon`, on its page (`PageShell`, `AppList`, `AppForm`, `AppSettings`, `entity` of `Screen`). In the content, a kind is an `IconTile` or a `Badge tone={tone.pix} subtle`; a person is a `UserCell` or an `Avatar` (a customer in an order row is a person); a product or a place is an `Image`. A status (paid, late, failed) is never a kind: it is a `StatusChip`.
2. **What does this screen have that a table of the same data does not?** One thing, taken from the job the person does here:
   - a list: the summary says what waits ("8 orders, 2 to ship today"), and the row starts with who or what it is, with the number as its `note`, even when the brief lists the number first; the whole row opens the record (`TableRow href`);
   - a form: a preview that answers every keystroke (the card, the message, the page as others will see it);
   - a dashboard: "needs you", the two or three things to do today, each a link to where it is done. With one thing, it is a full-width row above the numbers: in a grid beside a chart, its card stretches around a hole;
   - a record: what happens next, with its date and its button;
   - settings: what the choice changes, shown under it ("Now: Tuesday, 4:13 AM"). A tab holds two or three sections, not one per topic of the brief: a photo and two fields leave half the screen empty, so the profile shares its tab with language and time zone. An `aside` is for a `Card` with a preview or help; three loose lines of text are not one.
3. **How does it look with 0, 2 and 40 items?** With 0, an `EmptyState` with its `scene` and the first action. With 2, still a composed page: a list keeps its table, a dashboard gives the free room to what to do next. With 40, pages or a virtual list.

The words are the app's language: `<I18nProvider locale="pt-BR">` in the root layout (`setLocale('pt-BR')` in an app with no server render) puts the library's own words, numbers and dates in it. Yours come from `const format = useFormat()`: `format.date(order.date)`, `format.currency(order.total, "BRL")`. The plain `formatDate` and `formatCurrency` write English unless you pass a locale; `<html lang="pt-BR">` tells the browser.

Colour that says nothing is noise: no gradient, no glow, no second accent, no icon in front of every label. If you cannot say what a colour names, use `neutral`.

## 5. States

Open [states](./states.md) and walk the catalogue item by item. Write the list in your reply before you build: each item is **applies** (and what the screen shows) or **does not apply** (and the reason). An item with no answer is not skipped; it is a question for the person.

## 6. Realistic, messy data

Build and look at the screen with data that breaks things, in pt-BR and in en, never with three tidy rows.

| Case | pt-BR | en |
|---|---|---|
| Long name | `Maria Fernanda de Albuquerque Santos` | `Alexandria Montgomery-Featherstonehaugh III` |
| Money | `R$ 1.234.567,89` | `$1,234,567.89` |
| Date and time | `31/12/2026 23:59` | `12/31/2026, 11:59 PM` |
| A long note | 400 characters, no spaces in one word | the same |
| How many | 40 rows, then 0 rows, then a failed load | the same |

Format with the library (`formatCurrency`, `formatDate` and the rest of `@codeatlasdev/ui/utils/format`), not by hand. Missing values show `—`, never `undefined` or `null`.

## 7. Build with library pieces only

1. Take each piece from the Need → Component table in [SKILL.md](../SKILL.md#need--component). Props: `get_component`.
2. Nothing fits: `search_ui({ query })`, then the workarounds table. Still nothing: the smallest workaround with its `ca-ui-workaround` marker ([library-gaps.md](../references/library-gaps.md)).
3. Need a look the library has? Use the piece and its props. A hand-made look-alike (a `div` that is a `Card`, a `span` that is a `Badge`) is a defect the checker names; a value you hard-code (`#1e293b`, `12px`) has a token: `--ca-*`, `var(--ca-space-N)`, or a prop step.
4. Layout is `Flex`, `Stack` and `Grid` ([layout.md](../references/layout.md)).

## 8. check_svelte and the type check

Run `check_svelte` on the files you wrote (CLI: `codeatlas-ui check`). It answers in milliseconds and names the nearest real component, prop or snippet for every unknown. It does not compile: a call to a method that does not exist passes it. So run the type check too: `codeatlas-ui check --types <files>` (MCP `check_svelte` with `path` and `types: true`) lists the app's `svelte-check` errors of those files. A deprecated component is named with its replacement (`deprecated-component`), and a money column of `SimpleTable` wants `class="num"`. Fix every finding of both and run again until clean; do not go on with a screen that fails either.

## 9. audit_screen

Run `audit_screen` on the route (CLI: `codeatlas-ui audit`). It renders the page at 320, 360, 390, 768, 1280 and 1920 px, in light and dark, scrolled to the end, and reports findings: the rule id, Check, Why, Fix with the measured value, the selector and, in a dev build, the file and line. `codeatlas-ui audit --all` covers every static route.

- The page did not render: say so, fix the render error, run it again. Nothing is critiqued before it renders.
- No browser found: it uses the project's Playwright or an installed Chrome, Edge or Chromium; attach to a running one with `cdp: "http://127.0.0.1:9222"`. Still none: open the page and read the dev overlay's findings at `GET /__ca/audit`, else say so under **Left open**; run `check_svelte`, `svelte-check` and `codeatlas-ui lint`; look at 360 and 1280 px yourself.

## 10. Fix only what a finding names

A finding the user wants as it is gets `data-ca-audit-ignore="<rule>: <reason>"` on the element, and a line under **Decisions**. Never use it to reach zero.

For each finding, in order of severity (`error` before `warn`):

1. Find the rule: [rules.md](../references/rules.md) (Check, Why, Fix) or the row in [incorrect-correct.md](../references/incorrect-correct.md).
2. Apply the fix it names, to the element it names. No new layout, no new sections, no restyling of what passed: this step is for findings. A change of composition is a separate decision, made in [design](./design.md).
3. Run `check_svelte` and `audit_screen` again.

Keep the revision only if it has **fewer findings and none new**; otherwise revert it and try the fix again another way. At most 3 rounds. A finding you will not fix stays visible: its rule id and the reason go under **Left open**. A rule that does not apply to this screen is answered the same way, with its scope (`applies:` line in [rules.md](../references/rules.md)).

## 11. Closing summary

End with exactly this shape, in the user's language, short:

```
**Made**       what exists now: the files, the screen, its kind and its states
**Decisions**  what you chose and why: assumed brief fields, which states do not apply, each workaround (with its marker)
**Checked**    each gate with its result: compiles, svelte-check, check_svelte, audit_screen (rounds, findings before and after), widths and schemes
**Left open**  every finding you kept (rule id + reason), every gate that did not run (and why), every question for the person
```

Nothing is "done" that is not under **Checked** with a result.
