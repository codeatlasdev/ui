# Building with @codeatlasdev/ui

The public API as the library's own components, demos and site pages use it: page layouts, components by area, tokens, themes, stores and the catalog of strings. AGENTS.md (the contributor guide) points here; the generated, always-current reference is the skill (`.agents/skills/codeatlas-ui/references/components/<Name>.md`, `references/exports/*.md`) and the MCP server (`get_component`, `get_export`). Never guess a prop: read it there.

## Spacing system (global tokens)

**Every component uses CSS variables, never hardcoded px values.**

```css
/* Spacing scale: base 4px */
--ca-space-1:  4px
--ca-space-2:  8px
--ca-space-3:  12px
--ca-space-4:  16px
--ca-space-5:  20px
--ca-space-6:  24px
--ca-space-7:  28px
--ca-space-8:  32px
--ca-space-10: 40px
--ca-space-12: 48px
--ca-space-16: 64px

/* Page layout: consistent padding across ALL page layouts */
--ca-page-px:    24px   /* default horizontal padding */
--ca-page-px-sm: 16px   /* mobile horizontal padding */
--ca-page-pt:    20px   /* default top padding */
--ca-page-pt-sm: 14px   /* mobile top padding */
--ca-page-gap:   20px   /* gap between sections */
```

---

## Utility classes (`global.css` → available in every app)

Imported automatically via `global.css`. No extra configuration needed.

| Class | Use |
|---|---|
| `ca-search-field` | Toolbar search field: `flex:1`, `min-width:180px`, `max-width:320px` |
| `ca-toolbar-spacer` | `flex:1`: pushes items to the right side of the toolbar |
| `ca-page-info` | "1–8 of 240" text in the pagination footer |
| `ca-row-actions` | Row actions: hidden by default, visible on hover |
| `ca-btn-danger` | Red outlined button |
| `ca-btn-danger-ghost` | Red ghost/text button |
| `ca-bar-fill` | Dynamic progress bar: uses the `--bar-w` CSS var |
| `ca-bar-fill--warn` | Warning variant of the bar |
| `ca-pricing-cta` | CTA button at the bottom of a pricing card (`width:100%; margin-top:auto`) |
| `ca-truncate` | (opt-in: `import "@codeatlasdev/ui/styles/text.css"`) One line with an ellipsis; `min-width: 0` built in, so it shrinks as a flex or grid child instead of pushing the page sideways |
| `ca-clamp` | (opt-in, `styles/text.css`) `--ca-clamp` lines (default 2) then an ellipsis; text that fits shows whole |
| `ca-sr-only` | Visually hidden, still in the a11y tree (table `<caption>`, unlabeled control, extra AT-only text). Never `display:none`/`aria-hidden` for this |
| `ca-sr-only ca-sr-only--focusable` | Same, but shown again while it or a descendant has focus (skip links) |

---

This is the most important rule for staying consistent across the site and real apps.

### `AppList`: fullscreen list/CRUD

**When to use:** an entity list page (users, orders, invoices, etc.)

Behavior: the page does NOT scroll. Only the table scrolls. Header, toolbar and pagination footer stay fixed.

```svelte
<AppList title="Users" data={users} searchKeys={['name', 'email']} perPage={8}>
  {#snippet actions()}
    <Button variant="filled" href="/users/new">+ New user</Button>
  {/snippet}

  {#snippet filters(list)}
    <FilterGroup options={roleOpts} value={list.filters['role']}
                 onchange={(v) => list.setFilter('role', v)} />
  {/snippet}

  {#snippet children(list)}
    <SimpleTable>
      <thead><tr><th>Name</th><th>Role</th><th>Status</th></tr></thead>
      <tbody>
        {#each list.rows as u (u.id)}
          <tr>
            <td class="primary"><UserCell name={u.name} email={u.email} /></td>
            <td>{u.role}</td>
            <td><StatusChip status={u.status === 'active' ? 'success' : 'neutral'} /></td>
          </tr>
        {/each}
      </tbody>
    </SimpleTable>
  {/snippet}
</AppList>
```

With `data`, `AppList` renders search, count, pagination and empty state on its own. Use manual `toolbar`/`footer` only when pagination happens on the server.

---

### `AppForm`: create/edit form

**When to use:** a page to create or edit an entity (New User, Edit Post, etc.)

Behavior: header and footer stay fixed. Only the form body scrolls.

```svelte
<AppForm title="New User" description="Fill in the details to create a new user.">
  {#snippet leading()}
    <!-- back button goes here -->
    <Button variant="ghost" size="sm" href="/users">
      {#snippet leading()}<ArrowLeft size={15} />{/snippet}
    </Button>
  {/snippet}

  <!-- FormSection layout="grid" is the default: text fields sit in 2 columns -->
  <FormSection title="Account details" description="Basic information.">
    <TextField label="Full name" bind:value={name} />
    <TextField label="Email" type="email" bind:value={email} />
    <Select label="Role" bind:value={role} options={roleOpts} />
  </FormSection>

  <!-- layout="list" for Switch, SettingItem, Divider -->
  <FormSection title="Notifications" layout="list">
    <Switch label="Send welcome email" bind:checked={notify} />
  </FormSection>

  {#snippet footer()}
    <Button variant="ghost" href="/users">Cancel</Button>
    <Button variant="filled" onclick={save} disabled={saving || !name || !email}>
      {saving ? 'Saving…' : 'Create user'}
    </Button>
  {/snippet}
</AppForm>
```

**`AppForm` rules:**
- The back button goes in `{#snippet leading()}`, not as the first child of the form
- Cancel/save actions go in `{#snippet footer()}`, never in the body
- Do not pass `maxWidth`: the content takes all available space
- `FormSection` default `layout="grid"` works for text fields
- `FormSection layout="list"` for Switch/SettingItem (no gap, flush)
- `FormSection layout="stack"` for composite blocks (Avatar + fields)

---

### `AppSettings`: settings with side navigation

**When to use:** a settings page with multiple sections (Workspace, Notifications, Security, etc.)

Behavior: fixed side nav on the left. The right content scrolls.

```svelte
<script lang="ts">
  import { AppSettings, FormSection, SettingItem, Switch, Button, Divider } from '@codeatlasdev/ui';
  import { Settings, Bell, Shield } from '@lucide/svelte';

  const TABS = [
    { value: 'general',  label: 'General',       icon: Settings },
    { value: 'notifs',   label: 'Notifications',  icon: Bell     },
    { value: 'security', label: 'Security',       icon: Shield   },
  ];

  let tab    = $state('general');
  let saving = $state(false);

  function save() { saving = true; setTimeout(() => (saving = false), 900); }
</script>

<AppSettings
  title="Settings"
  description="Manage your workspace."
  tabs={TABS}
  activeTab={tab}
  onTabChange={(t) => (tab = t)}
>
  {#snippet actions()}
    <Button variant="filled" size="sm" onclick={save} disabled={saving}>
      {saving ? 'Saving…' : 'Save changes'}
    </Button>
  {/snippet}

  {#if tab === 'general'}
    <FormSection title="Workspace">
      <TextField label="Name" bind:value={workspaceName} />
      <Select label="Timezone" bind:value={timezone} options={tzOpts} />
    </FormSection>
  {/if}

  {#if tab === 'notifs'}
    <FormSection title="Email" layout="list">
      <SettingItem label="New signups" description="Email on every new user.">
        <Switch bind:checked={emailSignup} />
      </SettingItem>
      <Divider />
      <SettingItem label="System errors" description="Critical alerts.">
        <Switch bind:checked={emailErrors} />
      </SettingItem>
    </FormSection>
  {/if}
</AppSettings>
```

**`AppSettings` rules:**
- Do not pass `maxWidth`: the content takes the whole available area
- Each tab renders with `{#if tab === 'x'}` in the body
- `FormSection layout="list"` for `SettingItem` + `Switch` (the most common pattern in settings)
- `FormSection layout="grid"` for text fields (name, email, etc.)
- Global actions (Save/Cancel) go in `{#snippet actions()}`

---

### `MobilePane` and `StickyActions`: native-feeling mobile

```svelte
<MobilePane bind:open={chatOpen} title="Maria" onback={() => (chatId = null)}>
  {#snippet actions()}<IconButton aria-label="More">…</IconButton>{/snippet}
  <Messages />
</MobilePane>

<StickyActions align="stretch" show={dirty}>
  <Button variant="ghost">Cancel</Button>
  <Button variant="filled">Save</Button>
</StickyActions>
```

`MobilePane`: `bind:open`, `title`, `onback?`, `actions?`, `headerTitle?` (replaces the title text), `scroll=true` (`false` when the body has its own scroll and composer). Never hand-roll `position: fixed` for full-screen mobile views. `AuthLayout` shows a brand strip below 768px (`mobileBrand`, default `true`); do not create a local `AuthBrand`.

---

### `PageShell`: dashboards and free-form content pages

**When to use:** dashboards, reports, analytics. Any page that is not a list, form or settings page.

```svelte
<PageShell title="Dashboard" description="Monday, Sep 22, 2026" maxWidth="1200px" gap={24}>
  {#snippet actions()}
    <Button variant="ghost" size="sm">Export</Button>
  {/snippet}

  <KpiGrid>
    <KpiCard title="Revenue" value="$112k" trend={18.4} icon={DollarSign} />
    <KpiCard title="Users"   value="24.8k" trend={12.1} icon={Users}      />
  </KpiGrid>

  <Card title="Revenue vs Expenses">
    <LineChart series={[...]} categories={months} area height="260px" />
  </Card>
</PageShell>
```

Units: `PageShell` `gap` is a number of pixels, and `KpiGrid` `gap` is a number of pixels or a CSS length. `Flex`, `Stack` and `Grid` take a spacing step instead (`gap="4"` is `--ca-space-4`, 16px) and `Grid` takes `columns`, not `cols`.

---

## `FormSection`: quick reference

| `layout` | Use when | Behavior |
|---|---|---|
| `"grid"` (default) | `TextField`, `Select`, `NumberField` | Auto-fill 2 columns, `minmax(260px, 1fr)` |
| `"list"` | `Switch`, `SettingItem`, `Divider` | Single column, no gap between items |
| `"stack"` | Composite blocks (Avatar + fields, groups) | Single column, `gap: 16px` |

**Never** wrap fields in `<Stack gap="4">` inside `FormSection`. Let `layout` do the work.

---

## Available components

### Page layout (App-level)
| Component | Use |
|---|---|
| `AppList` | Fullscreen list: table with internal scroll, fixed pagination |
| `AppForm` | Form: header + scrolling body + sticky footer; `aside` snippet for a companion column |
| `AppSettings` | Settings: side nav + scrollable content; `aside` snippet for a companion column |
| `PageShell` | Dashboard/content: normal scroll, max-width, configurable gap |
| `MobilePane` | Full screen above the shell on mobile (chat thread, history, detail): header with back, Escape closes, focus enters/returns, safe-area and virtual keyboard |
| `StickyActions` | Form action bar stuck to the end of the scroll (`align="end" \| "stretch"`, `show`): themed bar chrome, safe-area and virtual keyboard |

**Never leave the usable width empty.** A page capped at a reading measure on a wide desktop fills the rest with an `aside` snippet (`AppForm`, `AppSettings`, `PageFrame mode="page"`, `PageShell`: preview, help, status, a checklist; beside the content from a 1280px page, `asideWidth` 20rem, sticky; after the content on a phone) or with more columns (`CardGrid minItemWidth`, auto-fill). Never stretch a text field past its reading measure. Compose aside content from `Card`, `Stat` and `Stepper`.

### Content layout
| Component | Use |
|---|---|
| `FormSection` | Form section: title, description, grid/list/stack of fields |
| `SettingItem` | Settings row: label + description + control (Switch, Button) |
| `Card` | Titled container: `title`, `headingLevel`, `padding`, `flush`, `full`, `skeleton`, `href`, `headerActions` |
| `Surface` | Painted container: `elevation`, `material`, `tone`, `variant`, `radius`, `interactive`, `glow`, `p`/`px`/`py` |
| `KpiCard` | Metric card: value, trend, icon |
| `KpiGrid` | Row of KpiCards that never ends on an empty cell (counts the children; never use `Grid` auto-fill for KPIs) |
| `Grid` | CSS grid with equal tracks: `columns` (1-12 or `{ base: 1, md: 3 }`), `gap` (spacing step). For `2fr 1fr` write `grid-template-columns` in a class |
| `Flex` | Flex container with `gap` (spacing step), `align`, `justify`, `direction`, `wrap` |
| `Stack` | Flex column with `gap` (spacing step) |
| `Box`, `Container`, `Section` | Padding box, width-capped centered column, page band |
| `EmptyState` | Empty state with icon, title, action |

### AppShell (app shell)
| Component | Description |
|---|---|
| `AppShellLayout` | Root layout: Rail + Panel + content |
| `Rail` | 52px side dock. Logo via `{#snippet brand()}`, actions via `{#snippet railBottom()}` |
| `Panel` | 200px navigation panel with spring animation |
| `BottomNav` | Bottom navigation for mobile |
| `MobileHeader` | Mobile header |

### Surfaces
| Component | Use |
|---|---|
| `Surface` | Generic container with `material` (`auto` follows the theme; `solid`, `frosted`, `glass`, `liquid` are explicit), `elevation`, `tone`, `variant`, `radius` |
| `Card` | Surface with default padding, optional title, `flush`, `full` |
| `LiquidGlass` | The SVG refraction layer `Surface` paints for `material="liquid"`; rarely used directly |

`GlassCard`, `GlassSurface` and `Row` are deprecated and not for new code: use `Card`, `Surface` and `Flex` (`bunx @codeatlasdev/ui migrate --from 2 --write`).

### DataTable (TanStack Table v9)
```ts
import { DataTable, createCaTable, createCaColumnHelper, caTableFeatures } from "@codeatlasdev/ui/table";
```
- Server-side: `createCaTable` + `caTableFeatures` for server-side sorting/filtering/pagination
- `CaColumnDef<T>`: column type with metadata (`meta.label`, `meta.filterVariant`)
- For simple lists use `SimpleTable` + `UserCell` + `StatusChip`, which is lighter

### Display
`Avatar` · `Image` · `Badge` · `Alert` · `Chip` · `StatusChip` · `KpiCard` · `KpiGrid` · `EmptyState` · `Timeline` · `Sparkline` · `SimpleTable` · `LiveList` · `ExternalLink` · `ClampedText`

- **Streaming rows (SSE/WebSocket/bulk job)**: `LiveList` (`items`, `item` snippet, `total`, `status`, `label`). It is a `role="log"` with `aria-live="off"`: rows are summarised as one polite announcement per batch, auto-scroll follows only while the user is at the bottom (scrolling up pauses it and shows a "N new" button) and nothing ever calls `focus()`. Do not put `StatusChip` (it has `role="status"`) or any live region inside a row; use `Chip` or text.
- **External links**: `ExternalLink` (never hand-write `target="_blank"`): sets `rel="noopener noreferrer"`, an `aria-hidden` icon and a localised "(opens in a new tab)" for screen readers (`externalLink.newTab`). `Button href target="_blank"` already sets `rel`.
- **Long text with "Show more"**: `ClampedText lines={6}` (default 3) clamps with CSS and shows the toggle only when the text really overflows (measured, re-measured on resize); `bind:expanded`, `moreLabel`/`lessLabel` over the `clampedText` catalog. Never hand-roll `line-clamp` plus a button that is always there.
- **Export (CSV/JSON)**: `ExportMenu` (`data`, `filename`, `columns`, `formats`, `onexport`) or the helpers `toCsv` / `toJson` / `downloadFile` from the package root. CSV is RFC 4180 and neutralises spreadsheet formulas.

- **`SimpleTable` `responsive`**: `"scroll"` (default) or `"cards"`. With `cards`, when the table's own width is below 600px each `<tr>` becomes a card, the `<thead>` is hidden visually (kept for screen readers) and each `<td>` shows its column header via `::before { content: attr(data-label) }`. The table fills `data-label` from the header after hydration, but a server-rendered page paints before that and the rows then move (`cls`): **pass `data-label="Column"` on every `<td>`**, the same text as its `<th>`. A `<td>` that holds chips or tags also takes `data-cell="multi"`; an actions column takes `data-cell="actions"`. No local scroll wrappers needed. Inside `AppList` the toolbar wraps inside the gutter, so a search, a `FilterGroup` and an action need no extra layout.
  ```svelte
  <SimpleTable responsive="cards">
    <thead><tr><th>Name</th><th>Status</th></tr></thead>
    <tbody>{#each rows as r}<tr><td data-label="Name">{r.name}</td><td data-label="Status">{r.status}</td></tr>{/each}</tbody>
  </SimpleTable>
  ```
- **Touch target**: `--ca-touch-target: 44px` (`tokens.css`). Under `@media (pointer: coarse)` it becomes `min-height`/`min-width` of `IconButton`, the `Select` trigger, `TabsTrigger`, `ToggleGroup`, `SegmentedControl`, `PinInput` and calendar cells. It is a media query, not a prop: do not write 44px overrides in the app.

### Inputs (own primitives, themed by tokens)
`Button` · `IconButton` · `TextField` · `TextArea` · `Select` · `Combobox` · `Checkbox` · `Switch` · `Slider` · `ColorPicker` · `NumberField` · `FileUpload` · `Toggle` · `ToggleGroup` · `SegmentedControl` · `SwatchGroup` · `PinInput` · `CopyButton` · `DatePicker` · `DateRangePicker` · `DateField` · `TimeField` · `TimePicker` · `MonthPicker` · `Calendar` · `RangeCalendar`

- **`Button` / `IconButton` `loading`**: swaps `leading` (Button) or the icon (IconButton) for a `Spinner`, applies `aria-busy="true"`, disables the click (`onclick` does not fire) and keeps the label. Class: `ca-btn--loading`.
- **`ColorPicker`**: OKLCH area (lightness by chroma at the hue, cut at the sRGB gamut; one `role="slider"` with words in `aria-valuetext`), hue slider, optional opacity slider and `SwatchGroup`. `bind:value` is a CSS color (`oklch()` by default, `#rrggbb[aa]` with `format="hex"`), `label`, `alpha`, `swatches`, `disabled`, `onchange`. `ColorField picker` opens it in a `Popover` and keeps the contrast readout.
- **`Toggle`**: one pressed/unpressed button (`aria-pressed`), the standalone form of a `ToggleGroup` item with identical styling (shared `toggle-group.css`). `bind:pressed`, `label?`, `icon?`, `size="sm" | "md"`, `variant="outlined" | "ghost"`, `disabled`, `onchange(pressed)`. Icon-only needs `aria-label` (dev warning otherwise). Rest props go to the `<button>`.
- **`ToggleGroup`**: `type="single" | "multiple"`, `bind:value` (`string` or `string[]`), `items: { value, label?, icon?, disabled?, 'aria-label'? }[]` (an icon-only item requires `aria-label`), `size="sm" | "md"`, `variant="outlined" | "ghost"`, `orientation`, `onchange`.
- **`SegmentedControl`**: single `ToggleGroup` with a sliding pill (`.ca-seg__thumb`, no animation under `reducedMotion`). Props: `bind:value`, `items`, `size="sm" | "md"`, `fullWidth`, `disabled`, `onchange`.
- **`SwatchGroup`**: single-choice color picker (`role="radiogroup"`). `bind:value`, `items: { value, label?, color?, disabled? }[]` (without `color` the swatch paints from `data-preset={value}`; `value=""` means none selected), `size="sm" | "md"`, `disabled`, `onchange`. Under `pointer: coarse` the swatch itself is the 44px target.
- **`PinInput`**: OTP. `length=6`, `bind:value`, `type="numeric" | "text"`, `label`, `description`, `error`, `mask`, `oncomplete(value)`.
- **`CopyButton`**: `value`, `label="Copy"` (`''` = icon only), `size`, `variant="ghost"`, `toast?: string` (success message), `oncopy`. The icon becomes `Check` for 2s.
- **Dates** (`DateValue` values from `@internationalized/date`, re-exported by the root: `CalendarDate`, `Time`, `today`, `parseDate`…): `locale` (default: the chosen locale, else `pt-BR`), `weekStartsOn=1`, `minValue`, `maxValue`, `label`, `description`, `error`, `disabled`, `required`, `bind:value`.
  - `DatePicker`: field + popover with a calendar (`bind:open`, `granularity`, `numberOfMonths`, `closeOnDateSelect`, `name`, `triggerLabel`)
  - `DateRangePicker`: `value: DateRange` (`{ start, end }`), `closeOnRangeSelect`
  - `DateField`: only the typeable segments, no popover
  - `TimeField`: `value: Time`, `granularity="hour" | "minute" | "second"`, `hourCycle`
  - `TimePicker`: a `TimeField` plus a listbox popover of times (`step` minutes, default 15, `minValue`/`maxValue`, `bind:open`, `name`)
  - `MonthPicker`: month and year field plus a 12-month grid popover; `value` is a `CalendarDate` on the 1st of the month, `minValue`/`maxValue` disable whole months
  - `Calendar` / `RangeCalendar`: inline grid (`fixedWeeks`, `isDateDisabled`, `isDateUnavailable`; `fill` takes the container's width: the columns and months share it, a day stays square and centred)

```svelte
<Button loading={saving} onclick={save}>Save</Button>
<SegmentedControl bind:value={view} items={[{ value: "list", label: "List" }, { value: "grid", label: "Grid" }]} />
<DatePicker label="Delivery" bind:value={date} minValue={today(getLocalTimeZone())} />
<TimeField label="Time" bind:value={time} />
<PinInput length={6} oncomplete={verify} />
```

### Overlays
`Dialog` · `AlertDialog` · `Drawer` · `DropdownMenu` · `Popover` · `Tooltip` · `CommandPalette` · `NotificationBell`

- **`AlertDialog`**: confirmation that requires an answer (`role="alertdialog"`, no "X", clicking outside does not close). Props: `bind:open`, `title`, `description?`, `confirmLabel="Confirm"`, `cancelLabel="Cancel"`, `destructive?`, `pending?`, `onconfirm: () => void | Promise<void>`, `oncancel?`. With an async `onconfirm`: confirming shows a spinner, Cancel is disabled, and it closes on resolve (stays open if it throws). Replaces native `confirm()`.
- **`Sheet`**: bottom sheet below 768px, centered dialog above. `swipeToDismiss = true` (bottom layout only): drag the handle or the header (`.ca-sheet__grab`, `touch-action: none`, pointer capture) downward; it closes past 30% of the height or a velocity above 0.5 px/ms, otherwise it springs back with `Spring`. Disabled under `reducedMotion`. The panel moves via `translate` (no `transform`, no backdrop-filter on the panel). The overlay and scrollable bodies of Sheet/Drawer/Dialog use `touch-action: none` / `overscroll-behavior: contain`; the primitives' scroll lock (`primitives/scroll-lock.ts`) is enough on WebKit.
- **`Dialog`**: `size="sm" | "md" | "lg" | "xl" | "split"`. `split` = 1100×720, 2-column grid at ≥`md`, 1 column below. `chromeless` omits header/description/actions and zeroes the body padding (pass `title` for the accessible name; it stays visually hidden).
```svelte
<AlertDialog bind:open title="Delete lead?" description="This cannot be undone." confirmLabel="Delete" destructive onconfirm={() => api.remove(id)} />
<Dialog bind:open size="split" chromeless title="Lead">…</Dialog>
```

### Navigation
`Tabs` · `TabsList` · `TabsTrigger` · `TabsContent` · `Breadcrumb` · `Pagination` · `Stepper`

### Docs (documentation sites)
`DocsShell` (header + sidebar + page index; on mobile a compact header and menu in a `Sheet`) · `DocsHeader` (that header alone, so a landing or template page shares one top bar with the docs; opaque, no `<main>`) · `DocsNav` · `TableOfContents` (`variant="rail" | "inline"`) · `DocsSearch` + `searchDocs` · `CodeTabs`/`CodeTab` (copy, `sync` across groups) · `Callout` · `Steps` · `LinkCard` · `CardGrid` · `MethodBadge`. Markdown typography: wrap the HTML in `<div class="ca-prose">`; tables in `.ca-table-wrap`, code in `.ca-code` (shiki dual theme). Syntax highlighting is up to the consumer (shiki at build).

```svelte
<DocsShell {sections} active="api" {groups} {pathname} {headings}
  searchIndex={() => fetch('/search.json').then((r) => r.json())} onnavigate={goto}>
  {#snippet brand()}<Logo /> Docs{/snippet}
  <article class="ca-prose">…</article>
</DocsShell>
```

### Feedback
`Spinner` · `Skeleton` · `Progress` · `Toast` · `Toaster`

### Charts (ECharts): `@codeatlasdev/ui/charts`, requires `echarts` installed
`LineChart` · `BarChart` · `PieChart` · `ScatterChart` · `HeatmapChart` · `GaugeChart` · `RadarChart` · `Sparkline`

### Subpaths with an optional peer
Charts, DataTable and CodeSnippet are NOT in the root import. Each subpath requires its peer, and a build without it stops with the peer's name and `bun add <peer>` (the Vite plugin; `doctor` and `check` flag the import before the build):

| import | peer |
|---|---|
| `@codeatlasdev/ui/charts` | `echarts` |
| `@codeatlasdev/ui/table` | `@tanstack/svelte-table` |
| `@codeatlasdev/ui/code` | `shiki` |
| `@codeatlasdev/ui/markdown` | `shiki` (code blocks) |
| `@codeatlasdev/ui/forms` | none (Brazilian masks, `MoneyInput`, ready-made fields) |
| `@codeatlasdev/ui/canvas` | none (`Canvas`, `Background`, `Controls`, `Minimap`, `CanvasPanel`, camera, R-tree, history, routing, JSON Canvas) |
| `@codeatlasdev/ui/canvas/flow` | none (`FlowEditor`, `defineBlocks`) |
| `@codeatlasdev/ui/canvas/layout` | optional `@dagrejs/dagre` or `elkjs`, passed as the app's own import (`dagreLayout`, `elkLayout`, `workerLayout`, `serveLayout`; `layeredLayout` is built in) |
| `@codeatlasdev/ui/canvas/board` | none (`Whiteboard`, `ShapeLayer`: the Canvas2D layer) |
| `@codeatlasdev/ui/canvas/export` | none (`exportSVG`, `exportPNG`, `pageTheme`) |
| `@codeatlasdev/ui/canvas/yjs` | optional `yjs` (`yCanvas`, `presence`, `RemoteCursors`) |
| `@codeatlasdev/ui/testing` | `axe-core` (test-only: `expectNoA11yViolations`, `checkA11y`) |

### `@codeatlasdev/ui/canvas`: infinite canvas, `canvas/flow`: FlowEditor, `WorkspaceFrame`

- A surface you pan and zoom with nodes and edges on it. Core is plain TypeScript (`canvas/core/*`: camera, wheel, R-tree, history, doc, routing, snapping, JSON Canvas): add behaviour there with a `bun:test` in `packages/ui/tests/canvas/canvas-*.test.ts`, never in a component. The document is immutable (`{ nodes, edges }`); every operation returns a new one and shares what it did not touch, which is what keeps a drag to one node's render.
- Keyboard and screen readers are part of the contract, not an add-on: one tab stop (the focused node, roving), arrows move spatially, Alt+arrows move the node and announce it, `C` connects by keyboard, Delete never drops focus to `<body>`. A new interaction that has only a pointer form is incomplete.
- Canvas2D (`canvas/board`): `layered` nodes are painted on one `<canvas>` and become DOM only when selected or focused (focus, names and text fields need an element); the drawing is data (`board/shapes.ts`, `boardOps`) so the layer, the SVG export and the DOM card of a selected item cannot drift apart. Colors for a canvas or a file are plain hex (`pageTheme`), never `var(--ca-*)`. Edge geometry lives in `core/geometry.ts`, shared by the canvas and the export.
- Layout engines and Yjs are the app's optional peers: the library takes the app's `import()` (a loader), never names the peer. Layout runs in a Worker through `workerLayout`/`serveLayout`.
- `Canvas` is a `role="group"` with `aria-roledescription="canvas"` (ADR 0002 §8), not `role="application"`.
- `FlowEditor`: under 900px the list is the default and a full editor, the map reads only. The palette's drag is pointer-only; the click is the keyboard and touch way to add.
- `WorkspaceFrame` (`@codeatlasdev/ui`): the page as a work area for an editor (thin bar, rail, side panel, overlay corners, notices as chips). Use it instead of `PageShell` when the surface needs the whole area.

### `@codeatlasdev/ui/forms`: Brazilian fields
```ts
import { MaskedField, MoneyInput, PhoneField, CepField, mask,
  maskCPF, maskCNPJ, maskCPFCNPJ, maskCEP, maskPhoneBR, maskDateBR, maskRG,
  isValidCPF, isValidCNPJ, isValidDateBR, centsToDisplay, parseInputToCents, currencyDecimals } from "@codeatlasdev/ui/forms";
```
| Symbol | Use |
|---|---|
| `MaskedField` | `TextField` + `mask: (raw) => string` + `validate?: (v) => string \| undefined` (runs on blur). Automatic `inputmode` (`numeric` for CPF/CEP/phone/date) |
| `MoneyInput` | `value` in the currency's **minor unit** (integer, bindable). `123456` displays `R$ 1.234,56` (BRL default). Props: `currency` (ISO 4217, decimals from `Intl`: USD 2, JPY 0, BHD 3), `locale` (BCP 47; defaults to the active i18n locale when `currency` is set, `pt-BR` when it is not), `min`, `max`, `allowNegative` (default `false`), `onchange(minorUnits)` |
| `PhoneField` | bindable `value` in **E.164** (`+5511987654321`; `''` if incomplete). `country="BR"` |
| `CepField` | masked `bind:value` + `onlookup?: (cep) => Promise<CepAddress \| null>` (the package does no fetching: inject ViaCEP), `onresolve(address)`, `bind:lookupPending` to disable dependent fields |
| `maskCPF` `maskCNPJ` `maskCPFCNPJ` `maskCEP` `maskPhoneBR` `maskDateBR` `maskRG` | Pure functions `(raw: string) => string` |
| `isValidCPF` `isValidCNPJ` `isValidDateBR` | Validation (check digits / real date) |
| `centsToDisplay(n, {currency, locale}?)` · `parseInputToCents(text, {currency, locale}?)` · `currencyDecimals(currency)` | `123456` ⇄ `"R$ 1.234,56"` (BRL / pt-BR default); `centsToDisplay(123456, {currency:"USD", locale:"en-US"})` → `"$1,234.56"` |
| `{@attach mask(maskCPF)}` | For a native `<input>`; preserves the cursor (counts digits before the caret) |

```svelte
<MaskedField label="CPF" mask={maskCPF} validate={(v) => (isValidCPF(v) ? undefined : "Invalid CPF")} bind:value={cpf} />
<MoneyInput label="Amount" bind:value={cents} min={0} />
<MoneyInput label="Price" currency="USD" locale="en-US" bind:value={usdCents} />
<PhoneField label="WhatsApp" bind:value={e164} />
<CepField label="CEP" bind:value={cep} bind:lookupPending onlookup={viaCep} onresolve={(a) => (street = a.logradouro)} />
```

`useForm` (root) accepts `arrays` for repeatable rows. Each array is a `FieldArrayState<T>` with `items`, `add(item)`, `remove(index)` and `move(from, to)`:
```ts
const form = useForm({ name: "" }, { arrays: { phones: [{ number: "" }] } });
form.arrays.phones.add({ number: "" });
form.arrays.phones.move(0, 1);
```

---

## TypeScript tokens

```ts
import {
  caColors,      // full OKLCH palette per preset
  caTypography,  // type scale (h1..h6, body1, body2, caption, label, button)
  caShape,       // border radii (xs, sm, md, lg, xl, pill)
  caTransitions, // easing and duration (fast, base, slow, spring)
  caZIndex,      // z-index scale (nav, dropdown, sticky, fixed, drawer, modal, snackbar, tooltip)
  caShadows,     // shadows
  caMaterials,   // material tokens (regular, thick, thin, ultrathin, ultrachick)
  springs,       // named springs { damping, stiffness, mass }: snappy, glide, soft, heavy, pop, bouncy, rebound, wobble
  springCurve,   // spring → { easing: "linear(…)", duration } for WAAPI/CSS; 0 ms under reduced motion
  springTween,   // spring → { easing: (t) => number, duration } for Svelte Tween and transitions
  nearestSpring, // maps your own { damping, stiffness, mass } onto a preset (gap <= 0.05 = use it)
} from "@codeatlasdev/ui";
```

Never write loose spring numbers in an app: pick a preset, and when `nearestSpring` finds none within 0.05, add a named preset to `tokens/springs.ts`. Svelte's `Spring` counts in frames (stiffness and damping between 0 and 1), so it cannot take these physical numbers: use `springTween`.

---

## CSS tokens (CSS variables)

```
/* Typography */
--ca-font-size-h1..h6 / body1 / body2 / caption / label / button

/* Radius */
--ca-radius-xs / sm / md / lg / xl / pill

/* Z-index */
--ca-z-nav / dropdown / sticky / fixed / drawer / modal / snackbar / tooltip

/* Animation */
--ca-ease-standard / decelerate / accelerate / spring
--ca-duration-fast / base / slow
/* Springs: opt-in, import "@codeatlasdev/ui/styles/springs.css" once next to global.css */
--ca-spring-snappy / glide / soft / heavy / pop / bouncy / rebound / wobble   (linear() curve of springs.<name>)
--ca-spring-<name>-duration                   (its settle time x --ca-motion-scale: 0 under reduced motion)

/* Surface fill and blur (every style rewrites these; they are translucent only under glass and frosted) */
--ca-glass-bg / --ca-glass-separator / --ca-glass-tint-* / --ca-glass-border
--ca-blur-ultra-thin / thin / regular / thick / chrome

/* Semantic colors */
--ca-brand-main / --ca-brand-light / --ca-brand-dark / --ca-brand-contrast / --ca-brand-h
--ca-semantic-success / warning / error / info
--ca-text-primary / secondary / disabled   (disabled = label of disabled controls only, >= 3:1; de-emphasised information uses --ca-text-hint)
--ca-surface-base / raised / sunken / overlay
--ca-outline-subtle / default / strong / control   (control = field and control edge, >= 3:1; subtle = dividers only)
--ca-focus-ring / --ca-state-indicator   (>= 3:1 on every surface and on hover/selected fills; components read these, never --ca-brand-main)
--ca-semantic-<error|success|warning|info>-fill / -contrast   (pairs, like brand-fill / brand-contrast; a solid semantic fill takes its own -contrast, never --ca-on-semantic)
--ca-action-hover / selected / disabled / disabled-bg   (disabled controls use tokens, never opacity)
--ca-overlay-bg / --ca-panel-bg   (near-opaque by default; --ca-overlay-bg-glass / --ca-panel-bg-glass are the see-through tints)
--ca-sheet-bg / -blur / -border / -shadow   (Dialog, AlertDialog, Drawer, Sheet: solid by default; the four on :root make them all glass)

/* Spacing (base 4px) */
--ca-space-1 (4px) .. --ca-space-16 (64px)

/* Page layout */
--ca-page-px    (24px)  ← horizontal padding on every page
--ca-page-px-sm (16px)  ← mobile
--ca-page-pt    (20px)  ← top padding
--ca-page-gap   (20px)  ← gap between sections
```

---

## Themes

```html
<html data-preset="ocean">
<!-- ocean | amber | crimson | cyan | violet | emerald | rose | slate -->
<html class="dark">
```

### Brand theme

Does the product have its own color? Generate a preset from the logo hex. The library derives hue, chroma and lightness (OKLCH) and emits the full token set, light and dark, inline in the `<head>`. No flash.

```ts
// src/lib/theme.ts: one place, used by the hook and the plugin
import type { ThemeOptions } from "@codeatlasdev/ui/vite"; // = Partial<ThemeDefinition>; "/astro" in Astro. Never the package root: Node cannot load its .svelte files

export const theme: ThemeOptions = {
  presets: [{ id: "acme", color: "#2563eb" }],
  defaultPreset: "acme",   // used until the user picks another
  defaultScheme: "system", // "light" | "dark" | "system"
  defaultStyle: "solid",   // the default; also "flat" | "outlined" | "tonal" | "clay" | "neumorphic" | "frosted" | "glass" | "chrome"
  fonts: { body: "Geist, system-ui, sans-serif" },
  radius: 1,               // multiplier of the radius scale
  density: "comfortable",  // or "compact"
  overrides: { light: { "--ca-card-padding": "16px" } },
};

// src/hooks.server.ts
export const handle = sequence(caThemeHandle(theme));

// vite.config.ts
plugins: [sveltekit(), caThemePlugin(theme)]
```

- `id` must not collide with a built-in preset; `defaultPreset` must exist (build error).
- The init script discards saved values the app does not know (old preset, invalid scheme/style) and falls back to the default.
- Sets `<meta name="theme-color">` to the preset surface and follows the OS in `system` before JS loads.
- Charts use the brand hex as the first series.
- `colorScheme` inherits the defaults on the client and on the server: `colorScheme.preset` starts at `"acme"`, `preference` at `defaultScheme`, `style` at `defaultStyle`. `caThemeHandle` and `caUI` register the theme for the server render (`setThemeDefaults(theme)` from `@codeatlasdev/ui/kit` does it for a custom server), so markup bound to the store does not ship the built-in amber. Prefer CSS that inherits from `<html>` over re-reading the store in markup.

### Cascade and overriding tokens

`core.css` declares `@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components`. `ca.reset` (`styles/reset.css`) makes `button, input, select, textarea` inherit the page font (`font: inherit`); a control needs no font rule of its own unless it sets a different one. **Every component `<style>` block (and `Dialog/dialog.css`, `Date/date.css`) is wrapped in `@layer ca.components { ... }`**, the last kit layer; app CSS is unlayered. Unlayered beats any layer regardless of specificity or source order, so an app overrides a kit rule with the same single-class selector (`.ca-btn:disabled`, `.ca-tf__wrap`, `.ca-dialog__body`), no `!important`, no doubled classes. To override package tokens, declare `--ca-*` on `:root`.

`global.css` = `core.css` (includes only the `amber` preset) + the other 7 presets. Apps that use a single preset import only `styles/core.css` + `styles/presets/<id>.css` (see `site/.../getting-started/performance.mdx`).

### Theme islands

```svelte
<section data-theme-scope="dark">…dark mode tokens in here, on any page…</section>
```

### Runtime tokens

`colorScheme.setTokens({ "--ca-brand-main": "#ff5500" })` writes a single `<style id="ca-runtime-tokens">`, persists it, and the init script reapplies it before the first paint. `setTokens({})` clears it.

---

## Stores

```ts
import { colorScheme, reducedMotion, responsive } from "@codeatlasdev/ui";

colorScheme.init()          // in the root layout (onMount); returns cleanup
colorScheme.toggle()        // switch dark/light
colorScheme.setPreset(id)   // change the color preset (colorScheme.presets lists the valid ones)
colorScheme.isDark          // reactive boolean
transparency.set(true)      // opaque surfaces, saved, before first paint; needs import "@codeatlasdev/ui/styles/transparency.css"

responsive.init()           // measures and starts following resize; returns cleanup
responsive.current          // 'xs' | 'sm' | 'md' | 'lg' | 'xl'; before init it is desktop
```

---

## Language (i18n)

Every piece of visible text the package generates (aria-label, placeholder, empty states, toasts, "Copy", "On this page"…) comes from a catalog. The default is **English**. `Locale` is any BCP 47 string; `en` and `pt-BR` are built in, others are added with `registerLocale`.

```svelte
<!-- SSR apps: src/routes/+layout.svelte. Request-scoped, never shared between requests. -->
<script>
  import { I18nProvider } from "@codeatlasdev/ui";
  let { data, children } = $props();
</script>
<I18nProvider locale={data.locale}>{@render children()}</I18nProvider>
```

```ts
// Client-only apps (SPA, Astro islands): one module-level locale.
import { registerLocale, setLocale } from "@codeatlasdev/ui";
registerLocale("es", { common: { close: "Cerrar" } }); // partial; missing keys fall back to en
setLocale("es");
```

- **Never call `setLocale` on the server**: it is a no-op there (dev warning), because module state would leak between concurrent requests. Use `I18nProvider`. A provider always wins over `setLocale`.
- `createErrorHandler({ locale })` takes the fallback-message language explicitly (string or `(event) => locale`); it reads no global state. Unexpected errors are always logged with `console.error` (id, method, path, original error); `report` adds to that log.
- The client `$state` behind `setLocale` is module-level: all islands on the same page share the language and re-render on change. `locale.value` reads it; inside a provider use `useLocale()`.
- **An explicit prop always wins** over the catalog: `<TableOfContents label="In this article" />`. Text props (`label`, `placeholder`, `confirmLabel`, `emptyText`, `ofLabel`…) no longer have a default; without the prop, the component uses the catalog.
- **Override phrases** without creating a locale: `<I18nProvider locale="pt-BR" messages={{ docs: { toc: "In this article" } }}>` or `setLocale("pt-BR", { … })`. Deep-merged over the catalog; a new `setLocale` call replaces the previous overrides.
- Date and time components default `locale` to the active UI language; the prop wins. Masks, money helpers and `utils/format` keep their own defaults.

---

## AppShell: usage pattern

```svelte
<script>
  import { AppShellLayout, NotificationBell, Avatar } from '@codeatlasdev/ui';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { MODULES } from '$lib/nav'; // Kit 3: '#lib/nav.ts'

  let { children } = $props();
  let notifications = $state([]);
</script>

<!-- In any authenticated app layout -->
<AppShellLayout
  modules={MODULES}
  pathname={page.url.pathname}
  persistPanel={false}
  onNavigate={(path) => goto(path)}
>
  {#snippet brand()}
    <!-- Logo at the top of the Rail and in the mobile header. Without it: "CA" -->
    <a href="/" aria-label="Acme"><AcmeLogo size={28} /></a>
  {/snippet}

  {#snippet railBottom()}
    <!-- Fixed items at the bottom of the rail: notifications, avatar, search -->
    <button class="ca-rail-btn" onclick={() => (cmdOpen = true)}>
      <Search size={16} />
    </button>
    <NotificationBell {notifications} />
    <a href="/profile" class="ca-rail-avatar">
      <Avatar alt={user.name} size="sm" />
    </a>
  {/snippet}

  <!-- No {#snippet header()}. The global header was removed -->
  <!-- Each page defines its own "header" via AppList/AppForm/AppSettings/PageShell -->

  {@render children?.()}
</AppShellLayout>
```

**Rule:** `AppShellLayout` has no global header. Each page defines its own top via `AppList` (header+toolbar), `AppForm` (header), `AppSettings` (header), or `PageShell` (header+body).

---

## Relationship with consuming projects

Every app that consumes the package must:
1. Install `@codeatlasdev/ui` from public npm (no `.npmrc`/auth)
2. Import `@codeatlasdev/ui/styles/global.css` in the root layout and register `caThemePlugin()` in `vite.config.ts`
3. Define the brand theme (`ThemeOptions`) and pass it to `caThemeHandle` and `caThemePlugin`
4. Use `AppShellLayout` as the root layout wrapper, with `brand` for the logo and `railBottom` for user actions
5. Build pages with `AppList`, `AppForm`, `AppSettings`, or `PageShell`, never manual wrappers

---
