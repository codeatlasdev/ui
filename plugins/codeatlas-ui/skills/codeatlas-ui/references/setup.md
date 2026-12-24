# Setup

Wire the package into an app once. Everything here is done by `bunx @codeatlasdev/ui init --write` on a fresh SvelteKit, Astro or plain Vite + Svelte app.

## Root layout, theme and hooks

```svelte
<!-- src/routes/+layout.svelte -->
<script>
  import '@codeatlasdev/ui/styles/global.css';
  // global.css already includes materials.css, themes and utilities
  import { colorScheme } from '@codeatlasdev/ui';
  import { onMount } from 'svelte';
  let { children } = $props();
  onMount(() => colorScheme.init());
</script>
{@render children()}
```

```ts
// src/lib/theme.ts: the one ThemeOptions object shared by the plugin and the hook.
// Type-only import from '@codeatlasdev/ui/vite' ('/astro' in Astro): vite.config loads this file in Node,
// which cannot evaluate the .svelte files behind the package root.
import type { ThemeOptions } from '@codeatlasdev/ui/vite';
export const theme: ThemeOptions = {
  presets: [{ id: 'acme', color: '#2563eb' }],
  defaultPreset: 'acme',
  defaultScheme: 'system',
};

// vite.config.ts (import with the .ts extension: Vite's native config loader needs it)
import { sveltekit } from '@sveltejs/kit/vite';
import { caErrorPlugin, caThemePlugin } from '@codeatlasdev/ui/vite';
import { theme } from './src/lib/theme.ts'; // keep the .ts extension: Vite 8's native config loader needs it
// caThemePlugin: anti-FOUC script + ssr.noExternal for @tanstack/svelte-table and shiki
// caErrorPlugin: scaffolds +error.svelte and error.html once, never overwrites. Order in `plugins` does not matter.
export default defineConfig({
  plugins: [sveltekit(), caThemePlugin(theme), caErrorPlugin({ scaffold: true, theme })],
});

// src/hooks.server.ts: theme script in SSR/prerendered pages + sanitized server errors
import { sequence } from '@sveltejs/kit/hooks';
import { caThemeHandle, createErrorHandler } from '@codeatlasdev/ui/kit';
import { theme } from './lib/theme.ts';
export const handle = sequence(caThemeHandle(theme));
export const handleError = createErrorHandler();
```

Always pass the same `theme` to `caThemeHandle(theme)` and `caThemePlugin(theme)`: called with no argument they fall back to the default brand and ignore your presets. `bunx @codeatlasdev/ui init` writes exactly this (plus `src/lib/theme.ts`, the layout and the viewport meta). Product with its own brand color? Put it in the shared `theme`: `{ presets: [{ id: "acme", color: "#2563eb" }], defaultPreset: "acme", defaultScheme: "system" }`. The full light/dark token set is generated from each preset's hex. Put the logo in `AppShellLayout` with `{#snippet brand()}`.

### SvelteKit 3 (peer allows `^2.12.0 || ^3.0.0`)

Check `@sveltejs/kit` in `package.json` before writing setup code. On Kit 3:

- `svelte.config.js` is ignored and has no `kit` namespace: pass `adapter` and the rest straight to `sveltekit({ adapter: adapter() })` in `vite.config.ts`.
- `tsconfig.json` must be `{ "extends": "$app/tsconfig" }` (`.svelte-kit/tsconfig.json` is gone).
- Import app code as `#lib/...` with the extension (`#lib/theme.ts`): Kit 3 removed `$lib` and Kit 2 resolves `#lib` too. It needs `"imports": { "#lib/*": "./src/lib/*" }` in `package.json` (`sv create` on Kit 3 and `codeatlas-ui init --write` on either write it), or use a relative path.
- Import the theme in `vite.config.ts` **with the `.ts` extension** (`./src/lib/theme.ts`), on Kit 2 and 3: Vite's native config loader rejects extensionless imports.

`bunx @codeatlasdev/ui init` reads the installed Kit version and does the `#lib` part; it only reports the `svelte.config.js` and tsconfig changes.

### Plain Vite + Svelte (no SvelteKit)

`init --write` detects `svelte` + `vite` without Kit and writes the four parts; `doctor` checks them:

1. `caThemePlugin(theme)` in `vite.config.ts`: it injects the theme script into every HTML page Vite serves or builds. Never `caErrorPlugin({ scaffold })`: it writes Kit routes.
2. In the entry `index.html` loads: `import "@codeatlasdev/ui/styles/global.css"` and `colorScheme.init()` before `mount()` or `hydrate()`.
3. `<Toaster />` once in the component you mount.
4. The viewport meta of `index.html` with `viewport-fit=cover`.

With a client router (yours, or a small one), call `setRouter({ navigate: (href) => go(href) })` from `@codeatlasdev/ui` once in the entry, before `mount()`: every internal link the kit draws (`Button href`, `IconButton href`, `Card href`, `LinkCard`, `Breadcrumb`, `PageShell backHref`, the shell's links, the `AuthLayout` logo) then goes to it on a plain click instead of reloading the page. A modified click, a `target`, a `download` or another origin stays the browser's, and a component's own `onNavigate` wins. For your own markup (a content area full of `<a>`), `interceptLinks()` applies the same rule with one listener on the document (or the root you pass) and returns its cleanup. Never call either in SvelteKit: Kit's router already follows a plain `<a>`. `doctor` warns (`spa-router`) when an app routes on the client without `setRouter`. Mount `<RouteProgress pending={…} />` and `<RouteChange pathname={…} />` once from your router's state: the bar, then scroll, focus on `#main` and the title announcement after each navigation (the `/kit` `NavigationProgress` and `RouteAnnouncer` do this for SvelteKit). The whole app: `get_recipe("spa")`.

A second HTML entry (another page in `build.rollupOptions.input`) repeats step 2 in its own module; the plugin covers its HTML. A page you prerender yourself with `svelte/server` uses the built `dist/index.html` as its template: the theme script is already in it. In dev, `@fontsource*` packages a Bun isolated install or pnpm keeps outside the project are served by the plugin.

## Heavy components live in subpaths

Charts, DataTable and CodeSnippet are NOT in the root import. Each needs its own peer installed.

| import from | components | install |
|---|---|---|
| `@codeatlasdev/ui/charts` | `LineChart` `BarChart` `PieChart` `ScatterChart` `HeatmapChart` `GaugeChart` `RadarChart` `Sparkline` + chart types | `echarts` |
| `@codeatlasdev/ui/table` | `DataTable*`, `Table`, `createCaTable`, `createCaColumnHelper`, `caTableFeatures`, `PaginationState`, `SortingState` | `@tanstack/svelte-table` |
| `@codeatlasdev/ui/code` | `CodeSnippet` | `shiki` |

`SimpleTable` and `UserCell` stay in the root import and need nothing extra.

Icons passed to components (`icon: Settings`) are `@lucide/svelte` components. The package uses it internally, but Bun's isolated linker does not expose it to the app: run `bun add @lucide/svelte` in the app before importing icons.

## Rules that do not fit the app

`check` and `lint` read `ui-guard.config.json`. An app written in one language: `{ "rules": { "i18n-literal": "off" } }` (the rule is already quiet until the app shows that it translates). Any rule a finding names is turned off the same way.
