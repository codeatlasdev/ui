---
name: codeatlas-ui
description: "Use when you build, review, polish or fix a screen with @codeatlasdev/ui: a page, form, list, dashboard or flow, its components, states and theme."
---

# @codeatlasdev/ui

Svelte 5 components that are prop-driven and compose like Lego. You build a screen from library pieces and let a checker tell you what is wrong; you do not fight a component with CSS. This file only routes: the work is in the playbooks.

## Start here

1. **The installed package outranks this skill.** The skill and its generated references track the `main` branch, which can be ahead of the project's `@codeatlasdev/ui`. Read `node_modules/@codeatlasdev/ui/package.json` and trust what that package answers: `get_component("Button")` (MCP) or `node_modules/@codeatlasdev/ui/dist/components.json`. Never guess a prop ([lookup.md](./references/lookup.md)).
2. **Pick the playbook.**

   | You are asked to | Read |
   |---|---|
   | Build a screen, a page or a flow from a brief | [design](./playbooks/design.md) for what it is, then [build-screen](./playbooks/build-screen.md) |
   | Make it beautiful, alive or memorable, redesign it, or judge a screenshot | [design](./playbooks/design.md), with the [defect signatures](./references/signatures.md) and the [moves](./references/moves.md) |
   | Review a screen, or refine it from findings | [critique](./playbooks/critique.md) |
   | Make a working screen look finished | [polish](./playbooks/polish.md) |
   | Decide which states a screen has (empty, error, loading, long data) | [states](./playbooks/states.md) |
   | Answer "it looks generic" or "it looks lifeless" on any screen, or make a landing page not look generated | [originality](./playbooks/originality.md) |

3. **Definition of done.** A screen is done when all six hold:
   1. It compiles and renders. A page that does not render is fixed first, never critiqued.
   2. The app's own type check is clean: `svelte-check` (`bun run check` in a SvelteKit app).
   3. `check_svelte` (MCP; CLI `codeatlas-ui check`) is clean: no unknown component, prop or snippet. It does not compile, so it never replaces step 2.
   4. `audit_screen` (MCP; CLI `codeatlas-ui audit`) is clean, or every finding is answered: fixed, or kept with its rule id and a reason under **Left open**.
   5. At most 3 rounds of check, fix, check again. A fix is kept only when it has fewer findings and none new; otherwise revert it. A new composition from [design](./playbooks/design.md) is compared as a picture with the best version so far, then has to be as clean as it was. After round 3 report what is left.
   6. The closing summary has the fixed shape **Made / Decisions / Checked / Left open** ([build-screen](./playbooks/build-screen.md)).

   A project without those tools (an older package, no MCP): run `svelte-check` and `codeatlas-ui lint`, open the screen at 360 and 1280 px in light and dark, and write under **Left open** that `audit_screen` did not run.
4. **Search before you build.** Nothing in the table below fits? `search_ui({ query })`, then [components.md](./references/components.md), then the [workarounds table](https://ui.codeatlas.com.br/docs/getting-started/workarounds/). Still nothing: build the smallest workaround and mark it ([library-gaps.md](./references/library-gaps.md)).

## Need → Component

Names come from the manifest. Props, defaults and parts of each are in its file; everything that is not a component is in [exports.md](./references/exports.md).

<!-- generated:need-to-component (packages/ui/scripts/manifest/skill.ts: NEEDS; rewritten by bun run --cwd packages/ui manifest -- --skill) -->
| Need | Use | Import |
|---|---|---|
| A whole screen: title, one primary action, a destructive action | [`Screen`](./references/components/Screen.md) | `@codeatlasdev/ui` |
| A list or table page with search and filters | [`AppList`](./references/components/AppList.md) [`FilterBar`](./references/components/FilterBar.md) | `@codeatlasdev/ui` |
| A create or edit form page | [`AppForm`](./references/components/AppForm.md) [`FormSection`](./references/components/FormSection.md) | `@codeatlasdev/ui` |
| A settings page | [`AppSettings`](./references/components/AppSettings.md) [`SettingGroup`](./references/components/SettingGroup.md) | `@codeatlasdev/ui` |
| A page of your own (record, dashboard) | [`PageShell`](./references/components/PageShell.md) [`Section`](./references/components/Section.md) | `@codeatlasdev/ui` |
| A side column beside one part of a page | [`AsideSplit`](./references/components/AsideSplit.md) | `@codeatlasdev/ui` |
| A record's header inside a pane or drawer | [`RecordHeader`](./references/components/RecordHeader.md) | `@codeatlasdev/ui` |
| App navigation (rail, panel, bottom bar) | [`AppShellLayout`](./references/components/AppShellLayout.md) | `@codeatlasdev/ui` |
| Data that loads: loading, empty, error | [`Boundary`](./references/components/Boundary.md) [`Skeleton`](./references/components/Skeleton.md) | `@codeatlasdev/ui` |
| Spacing and alignment | [`Flex`](./references/components/Flex.md) [`Stack`](./references/components/Stack.md) [`Grid`](./references/components/Grid.md) [`Box`](./references/components/Box.md) | `@codeatlasdev/ui` |
| A surface that groups content | [`Card`](./references/components/Card.md) [`Surface`](./references/components/Surface.md) | `@codeatlasdev/ui` |
| A button, a button with only an icon | [`Button`](./references/components/Button.md) [`IconButton`](./references/components/IconButton.md) | `@codeatlasdev/ui` |
| Text, number, password, money, date fields | [`TextField`](./references/components/TextField.md) [`NumberField`](./references/components/NumberField.md) [`MoneyInput`](./references/components/MoneyInput.md) [`DatePicker`](./references/components/DatePicker.md) | `@codeatlasdev/ui` `@codeatlasdev/ui/forms` |
| A comment box or note with @mentions | [`MentionField`](./references/components/MentionField.md) | `@codeatlasdev/ui` |
| Choose one or several from a list | [`Select`](./references/components/Select.md) [`Combobox`](./references/components/Combobox.md) [`ChipGroup`](./references/components/ChipGroup.md) [`RadioGroup`](./references/components/RadioGroup.md) | `@codeatlasdev/ui` |
| Choose one theme, cover or picture by sight | [`RadioGroup`](./references/components/RadioGroup.md) | `@codeatlasdev/ui` |
| Ask before something destructive | [`AlertDialog`](./references/components/AlertDialog.md) | `@codeatlasdev/ui` |
| A modal task or a form in a dialog | [`Dialog`](./references/components/Dialog.md) | `@codeatlasdev/ui` |
| A side panel, a bottom sheet on a phone | [`Drawer`](./references/components/Drawer.md) [`Sheet`](./references/components/Sheet.md) | `@codeatlasdev/ui` |
| A menu of actions | [`DropdownMenu`](./references/components/DropdownMenu.md) [`ContextMenu`](./references/components/ContextMenu.md) | `@codeatlasdev/ui` |
| Tabs, steps, a wizard | [`Tabs`](./references/components/Tabs.md) [`Stepper`](./references/components/Stepper.md) [`StepWizard`](./references/components/StepWizard.md) | `@codeatlasdev/ui` `@codeatlasdev/ui/forms` |
| A small table, a table with sorting and paging | [`SimpleTable`](./references/components/SimpleTable.md) [`DataTable`](./references/components/DataTable.md) | `@codeatlasdev/ui` `@codeatlasdev/ui/table` |
| A board with drag between columns | [`Kanban`](./references/components/Kanban.md) | `@codeatlasdev/ui` |
| Nothing here yet, nothing found | [`EmptyState`](./references/components/EmptyState.md) [`EmptyResults`](./references/components/EmptyResults.md) | `@codeatlasdev/ui` |
| Who or what a row is about: a person, a kind of thing, a picture | [`UserCell`](./references/components/UserCell.md) [`Avatar`](./references/components/Avatar.md) [`IconTile`](./references/components/IconTile.md) [`Image`](./references/components/Image.md) | `@codeatlasdev/ui` |
| A status, a count, a label on a record | [`StatusChip`](./references/components/StatusChip.md) [`Badge`](./references/components/Badge.md) [`Chip`](./references/components/Chip.md) | `@codeatlasdev/ui` |
| KPIs: number, trend line, a row | [`Stat`](./references/components/Stat.md) [`KpiCard`](./references/components/KpiCard.md) [`KpiGrid`](./references/components/KpiGrid.md) [`TrendLine`](./references/components/TrendLine.md) | `@codeatlasdev/ui` |
| A chart | [`LineChart`](./references/components/LineChart.md) [`BarChart`](./references/components/BarChart.md) [`Sparkline`](./references/components/Sparkline.md) | `@codeatlasdev/ui/charts` |
| A message after an action | [`Toaster`](./references/components/Toaster.md) | `@codeatlasdev/ui` |
| An error that stays on screen | [`Alert`](./references/components/Alert.md) [`ErrorPage`](./references/components/ErrorPage.md) [`QueryError`](./references/components/QueryError.md) | `@codeatlasdev/ui` |
| An external link, a download, a copy button, an id or a link to copy in a row | [`ExternalLink`](./references/components/ExternalLink.md) [`ExportMenu`](./references/components/ExportMenu.md) [`CopyButton`](./references/components/CopyButton.md) [`CopyText`](./references/components/CopyText.md) | `@codeatlasdev/ui` |
| Rows that arrive over time | [`LiveList`](./references/components/LiveList.md) [`VirtualList`](./references/components/VirtualList.md) | `@codeatlasdev/ui` |
| A file upload | [`FileUpload`](./references/components/FileUpload.md) | `@codeatlasdev/ui` |
| A full-screen view on a phone, a sticky action bar | [`MobilePane`](./references/components/MobilePane.md) [`StickyActions`](./references/components/StickyActions.md) | `@codeatlasdev/ui` |
| An unsaved changes bar with save and discard | [`SaveBar`](./references/components/SaveBar.md) | `@codeatlasdev/ui` |
| Sign in, sign up, reset | [`AuthLayout`](./references/components/AuthLayout.md) [`AuthCard`](./references/components/AuthCard.md) | `@codeatlasdev/ui` |
| Leave with unsaved changes | [`UnsavedGuard`](./references/components/UnsavedGuard.md) [`DirtyGuardDialog`](./references/components/DirtyGuardDialog.md) | `@codeatlasdev/ui/kit` `@codeatlasdev/ui` |
| A command palette, a search field | [`CommandPalette`](./references/components/CommandPalette.md) [`SearchField`](./references/components/SearchField.md) | `@codeatlasdev/ui` |
| Light and dark, one brand | [`ThemeToggle`](./references/components/ThemeToggle.md) [`ThemeIsland`](./references/components/ThemeIsland.md) | `@codeatlasdev/ui` |
| Public page metadata | [`Seo`](./references/components/Seo.md) | `@codeatlasdev/ui/seo` |
<!-- /generated:need-to-component -->

## Thought | Reality

| Thought | Reality |
|---|---|
| "I will style `.ca-btn` directly." | The rule or `get_component` names the prop or token that does it. `list_parts("Button")` says which `ca-*` parts are stable; app CSS on an internal part breaks on the next release. |
| "The library has no X, so I build it." | Search first (Start here, step 4). A real gap gets a `// ca-ui-workaround(#n)` marker and a `report_issue`, not a silent rebuild ([library-gaps.md](./references/library-gaps.md)). |
| "I know this prop." | A name that compiles by luck is not a contract. `get_component` before you write it, `check_svelte` after. |
| "The empty state can wait." | A collection with no empty state fails `empty-state-present`. Load data through `Boundary`: it requires the empty and the error state. |
| "It passes every check, so it is done." | A gray screen passes too. Three answers make it this app's screen: a colour per kind, the one thing it has that a table does not, how it looks with 0, 2 and 40 items ([build-screen](./playbooks/build-screen.md) step 4). |
| "It looks fine in Chromium at 1280." | Defects of generated pages show across widths. `audit_screen` renders 320, 360, 390, 768, 1280 and 1920, light and dark: for measures (cut, overlap, contrast, size), trust its findings over your eye. For what dominates, what is missing and what could be any product, open the picture ([design](./playbooks/design.md) step 5). |
| "A little padding, one hex, a 20px icon box is harmless." | Rule 2: every value is a token. A literal fails `literal-color`, `literal-size` or `layout-css`. |
| "`confirm()` is quicker." | `AlertDialog`, or `destructive` with `confirm` on a `Screen` action. |
| "`100vh`, a `setTimeout` focus, a 44 px override." | `var(--ca-vh)`; `primeKeyboard()` then `{@attach autofocus()}`; nothing, the 44 px is global under `(pointer: coarse)` ([mobile-theme-seo.md](./references/mobile-theme-seo.md)). |
| "The test data fits on one line." | It never does. Walk 40 rows, a 45-character name, `R$ 1.234.567,89`, empty and error ([states](./playbooks/states.md)). |
| "The id is a fine title." | `entity.title` is the human name; the id goes in `entity.id` (rule `raw-text`). |
| "That finding is wrong, I skip it." | Answer it: fix it, or keep it with the rule id and the reason under **Left open**. Silence is not an answer. |
| "One more round will fix it." | Stop at 3 rounds of fixes. A fix with more findings than the last is reverted, not patched. If the main thing of the screen does not work, more fixes will not help: change direction. |
| "I draw a look-alike so it matches the reference." | Use the library piece and change its props and the theme. A look-alike drifts and fails the checks the real one passes. |
| "`material="glass"` makes it look finished." | The default style is the finished look; glass is an opt-in `defaultStyle` ([glass.md](./references/glass.md)). |

## Rules that do not bend

Each one has the thing to do instead.

1. **Layout is `Flex`, `Stack`, `Grid` with token props**, never layout CSS: `gap="4"` is a spacing step (not pixels) and `Grid` takes `columns`, never `cols` ([layout.md](./references/layout.md)).
2. **Every value is a token** ([tokens.md](./references/tokens.md)): a colour is a semantic `--ca-*` role (a status colour the theme lacks is a domain token on the preset); spacing is `--ca-space-N` or a layout prop step (`gap="4"`); radius, type, motion, z-index and borders are their `--ca-*` families. A geometry the scale lacks (an icon box, a track height) is a named component variable `--ca-<component>-<property>`, declared once on the component root, never a bare number. The same goes for durations, easing, opacity and type. A component's own variables are listed with their defaults in its reference and `list_parts`: restyle by setting one, not by overriding its CSS. `codeatlas-ui lint` and `check_svelte` flag a literal colour (`literal-color`) and size (`literal-size`, `layout-css`).
3. **`AppShellLayout` belongs in authenticated route layouts** (`painel/+layout.svelte`), never in a shared one ([appshell.md](./references/appshell.md)).
4. **A live map or canvas behind every screen goes in the `stage` snippet of `AppShellLayout`**, not a hand-built `position: absolute` layer: it mounts once, is click-through (panels use `class="ca-stage-panel"`) and reads `--ca-shell-inset-*`. Hide and pause it with `stageVisible` or `data-ca-stage="hidden"` on `<html>`.
5. **CSS imports go once, in the root layout.**
6. **Import from `@codeatlasdev/ui` or its subpaths**, never from internal paths such as `../../../components/Button`.
7. **Write for the default style.** The theme decides how things look (`ThemeOptions`, `defaultStyle` is `solid`); do not add `material="glass"`, `variant="glass"` or blur CSS to look finished.

## References

One level deep from here. The generated ones are rewritten by `bun run --cwd packages/ui manifest -- --skill`.

| File | What is in it |
|---|---|
| [setup.md](./references/setup.md) | Root layout, `ThemeOptions`, Vite and hooks, SvelteKit 3, heavy components in subpaths, icons |
| [lookup.md](./references/lookup.md) | The MCP tools and the offline files that answer for the installed version |
| [components.md](./references/components.md) | Generated: every component with its import and a file of props, defaults, snippets and parts |
| [exports.md](./references/exports.md) | Generated: functions, stores, constants and types, one file per import path |
| [rules.md](./references/rules.md) | Generated: every interface rule with Check, Why, Fix, strength and sources; a finding names its id |
| [incorrect-correct.md](./references/incorrect-correct.md) | Generated: code pairs and every rule's fix, to look up a finding |
| [tokens.md](./references/tokens.md) | Generated: every public `--ca-*` token by group, light and dark value, what it is for |
| [layout.md](./references/layout.md) | `Flex`, `Stack`, `Grid`, `Box`, `Container`, `Section`: token props and composition |
| [page-templates.md](./references/page-templates.md) | `AppList`, `AppForm`, `AppSettings`, `PageShell` |
| [appshell.md](./references/appshell.md) | Navigation shell setup |
| [usage-examples.md](./references/usage-examples.md) | Curated usage examples: buttons, inputs, display, overlays |
| [mobile-theme-seo.md](./references/mobile-theme-seo.md) | Viewport, keyboard, safe areas, theme, SEO, accessibility tests |
| [glass.md](./references/glass.md) | The opt-in glass and frosted styles and what breaks the blur |
| [actions.md](./references/actions.md) | Every export of `@codeatlasdev/ui/actions` and when to use it |
| [demos.md](./references/demos.md) | Generated: numbered demos |
| [pick-a-demo.md](./references/pick-a-demo.md) | Porting a demo the user picked by number |
| [library-gaps.md](./references/library-gaps.md) | Workaround markers and `report_issue` |
| [migrate-react.md](./references/migrate-react.md) | Moving a React app (MUI, shadcn/Radix, Chakra) |
