<div align="center">

# CodeAtlas UI

### The Svelte 5 UI library for apps people want to use.

Free components and whole screens for SvelteKit and Astro. One file sets the look, and one command finds what is broken on the page.

[![npm](https://img.shields.io/npm/v/@codeatlasdev/ui?style=flat-square&label=npm&color=111)](https://www.npmjs.com/package/@codeatlasdev/ui)
[![downloads](https://img.shields.io/npm/dm/@codeatlasdev/ui?style=flat-square&color=111)](https://www.npmjs.com/package/@codeatlasdev/ui)
[![svelte 5](https://img.shields.io/badge/svelte-5_runes-111?style=flat-square)](https://svelte.dev)
[![license](https://img.shields.io/npm/l/@codeatlasdev/ui?style=flat-square&color=111)](https://github.com/codeatlasdev/ui/blob/main/LICENSE)

**[Docs](https://ui.codeatlas.com.br/docs/)** · [Gallery](https://ui.codeatlas.com.br/gallery/) · [Theme Studio](https://ui.codeatlas.com.br/theme/) · [Templates](https://ui.codeatlas.com.br/templates/) · [Changelog](https://ui.codeatlas.com.br/changelog/) · [llms.txt](https://ui.codeatlas.com.br/llms.txt)

<a href="https://ui.codeatlas.com.br/templates/"><img src="https://raw.githubusercontent.com/codeatlasdev/ui/main/.github/assets/products.jpg" width="1280" alt="Four products built with the same components: a running coach, a support inbox, a bank sign-in and a table planner."></a>

</div>

## What is CodeAtlas UI?

`@codeatlasdev/ui` is a Svelte 5 component library and design system for SvelteKit and Astro. You get finished page layouts (list, form, settings, dashboard, auth, docs) on top of over 400 components, themed from a single brand color. It runs on its own headless primitives, with no other component library underneath, and every component is written in Svelte 5 runes.

It is also built to be read by coding agents: the package ships an MCP server, agent skills and a generated API manifest, so Claude Code, Codex, Cursor and others use the real props instead of guessing.

## How do I install it?

```sh
bun add @codeatlasdev/ui
bunx @codeatlasdev/ui init --write     # npm: npx @codeatlasdev/ui init --write
```

`init` detects SvelteKit 2, SvelteKit 3, Astro or Vite + Svelte and wires everything: the stylesheet, the theme, dark mode with no white flash on first paint, error pages and the server hook. Prefer to do it by hand? Follow [installation](https://ui.codeatlas.com.br/docs/getting-started/installation/).

Do you build with Claude Code, Codex, Cursor or another agent? Add `--agents auto`: it also gets the skills, the MCP server and a check that runs after every edit. [What happens next](https://ui.codeatlas.com.br/docs/getting-started/agents/).

```sh
bunx @codeatlasdev/ui init --agents auto --write
```

## How do I build a full page?

Pick the page component that matches the screen. This is a complete users list:

```svelte
<AppList title="Users" data={users} searchKeys={['name', 'email']}>
  {#snippet children(list)}
    <SimpleTable responsive="cards">
      <thead><tr><th>User</th><th>Role</th></tr></thead>
      <tbody>
        {#each list.rows as u (u.id)}
          <tr><td><UserCell name={u.name} email={u.email} /></td><td>{u.role}</td></tr>
        {/each}
      </tbody>
    </SimpleTable>
  {/snippet}
</AppList>
```

Search, pagination, the empty state and the card layout on phones come with it. CSS you wrote: none.

| Screen | Component |
|---|---|
| App frame with rail, panel and mobile nav | `AppShellLayout` |
| List or CRUD table | `AppList` |
| Create or edit form | `AppForm` |
| Settings with side tabs | `AppSettings` |
| Dashboard or report | `PageShell` + `KpiGrid` + charts |
| Sign in, sign up, reset | `AuthLayout` |
| Documentation site | `DocsShell` |
| Full-screen view on mobile | `MobilePane` |

Every one of them has a copy-paste recipe in the [docs](https://ui.codeatlas.com.br/docs/getting-started/recipes/) and in [llms.txt](https://ui.codeatlas.com.br/llms.txt).

## How do I make it look like my brand?

Give it one hex color:

```ts
// src/lib/theme.ts
import type { ThemeOptions } from "@codeatlasdev/ui/vite";

export const theme: ThemeOptions = {
  presets: [{ id: "acme", color: "#2563eb" }],
  defaultPreset: "acme",
};
```

The whole palette is derived from it in OKLCH, light and dark, with contrast checked at build time. From there you choose how far to go:

- 8 built-in color presets, radius, density and fonts in the same object.
- 9 surface styles through `defaultStyle`: solid (the default), flat, outlined, tonal, clay, neumorphic, frosted, glass and chrome.
- 15 design styles (`designStyle('swiss')`, `'brutalism'`, `'editorial'`, `'terminal'`, `'sketchbook'`, `'liquid'`…): same components, a different visual language.
- The [Theme Studio](https://ui.codeatlas.com.br/theme/) to tune it all live and copy the result.

## Does it work with AI coding agents?

Yes. The agent tools are generated from the same source as the components, so they cannot drift from the code you install.

| What | What it gives the agent |
|---|---|
| `ca-ui-mcp` (MCP server) | `get_component` for real props, `search_ui` across the gallery, `get_recipe` for whole pages, `check_svelte` to validate a file, `audit_screen` to inspect a rendered page |
| Agent skills | The rules of the library and a reference per component, generated from the source |
| `codeatlas-ui check` | Static check of `.svelte` files: unknown components and props (with the nearest real name), deep imports, unstable selectors. No browser |
| `codeatlas-ui audit` | Opens your pages from 320 to 1280 px in light and dark and lists what a person would trip over, with the fix |
| [llms.txt](https://ui.codeatlas.com.br/llms.txt) and markdown twins | Every docs page and all 450+ numbered demos as plain markdown |

<img src="https://raw.githubusercontent.com/codeatlasdev/ui/main/.github/assets/audit.png" width="1280" alt="A flawed order card on a phone, beside the findings of codeatlas-ui audit: low contrast, sideways scroll, two buttons without a name and a target that is too small.">

## Is it accessible?

Accessibility is checked in the build, not left to each app:

- Text contrast is measured at 7:1 and outlines at 3:1 in every preset when `prefers-contrast: more` is on, and the theme build fails a pair under WCAG AA.
- Touch targets grow to 44 px on coarse pointers, with no override in your app.
- Overlays use the native `<dialog>` and popover top layer, so focus, Escape and stacking behave like the platform.
- Forced colors (Windows high contrast) has its own rules for every blurred or borderless surface.
- axe runs in the component tests. What it covers and what it does not is in the [accessibility guide](https://ui.codeatlas.com.br/docs/getting-started/accessibility/).

## What else is in the box?

| Area | Highlights | Import |
|---|---|---|
| Layout | `Box` `Flex` `Stack` `Grid` `Container` `Section` `Surface` `Card` | `@codeatlasdev/ui` |
| Inputs | `TextField` `Select` `Combobox` `DatePicker` `ColorPicker` `PinInput` `FileUpload` | `@codeatlasdev/ui` |
| Brazilian forms | CPF, CNPJ, CEP and phone masks, `MoneyInput` in minor units | `/forms` |
| Overlays | `Dialog` `AlertDialog` `Sheet` `Drawer` `Popover` `CommandPalette` | `@codeatlasdev/ui` |
| Data | `DataTable` (TanStack Table), `SimpleTable`, `LiveList`, CSV and JSON export | `/table` |
| Charts | Line, bar, pie, scatter, heatmap, gauge, radar, sparkline (ECharts) | `/charts` |
| Canvas | Infinite canvas, flow editor, whiteboard, auto layout, Yjs collaboration | `/canvas` |
| Content | Markdown, code highlighting, block editor, PDF, maps, motion, sound | `/markdown` `/code` `/map` … |
| SEO | `<Seo>`, JSON-LD, sitemap, generated favicons and Open Graph images | `/seo` `/vite` |

Heavy pieces are opt-in subpaths with optional peers: install `echarts`, `@tanstack/svelte-table` or `shiki` only when you import them.

## Does it need Tailwind?

No. It is plain CSS with custom properties, in cascade layers, so your own CSS wins without `!important`.

## Coming from React?

`codeatlas-ui migrate-react` lists the shadcn, Radix, Base UI and MUI imports of a React app with their replacement here, and fixes React props in ported `.svelte` files ([guide](https://ui.codeatlas.com.br/docs/getting-started/migrate-react/)). Upgrading between majors is `codeatlas-ui migrate`; see [upgrading](https://ui.codeatlas.com.br/docs/getting-started/upgrading/).

## How do I contribute?

```sh
git clone https://github.com/codeatlasdev/ui && cd ui
bun install && bun dev     # package watcher and docs site, one command
```

One issue, one small PR: `bun run issue:start <n>`, a failing test first, `bun run test` before pushing. The same commands work on Windows, macOS and Linux. Read [CONTRIBUTING.md](https://github.com/codeatlasdev/ui/blob/main/CONTRIBUTING.md) and [AGENTS.md](https://github.com/codeatlasdev/ui/blob/main/AGENTS.md).

[Code of conduct](https://github.com/codeatlasdev/ui/blob/main/CODE_OF_CONDUCT.md) · [Security](https://github.com/codeatlasdev/ui/blob/main/SECURITY.md) · MIT license

<div align="center">

<br>

Thanks to our main supporters **Fábio Henrique Araújo** ([@FabioHAraujo](https://github.com/FabioHAraujo)) and **Richardson Douglas** ([@Richards0nd](https://github.com/Richards0nd)) 💛

<sub>Made by <a href="https://codeatlas.com.br">CodeAtlas</a></sub>

</div>
