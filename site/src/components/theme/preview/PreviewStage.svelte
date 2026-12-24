<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { ChartScope } from '@codeatlasdev/ui/charts';
  import { directionOf } from '../directions';
  import { ISLAND, islandCSS } from '../studio-output';
  import { familyOf, loadFont } from '../fonts';
  import { toThemeOptions, type StudioState } from '../studio-state';
  import type { ScreenId } from './screens';
  import Dashboard from './screens/Dashboard.svelte';
  import Landing from './screens/Landing.svelte';
  import List from './screens/List.svelte';
  import Settings from './screens/Settings.svelte';

  interface Props {
    theme: StudioState;
    screen: ScreenId;
    width: 390 | 768 | 1280 | 'fit';
    compare: boolean;
  }
  let { theme, screen, width, compare }: Props = $props();

  const SCREEN = {
    settings: Settings,
    list: List,
    landing: Landing,
  } as const;
  const Current = $derived(screen === 'dashboard' ? null : SCREEN[screen]);
  const composed = $derived(directionOf(theme));

  // Side by side: one island per scheme. Otherwise one island with no scope of its own, which follows
  // the page's scheme (the header toggle) from the first paint: the site has one scheme, everywhere.
  const schemes = $derived<('light' | 'dark' | 'page')[]>(compare ? ['light', 'dark'] : ['page']);

  // A single text change per token write: the screens are never re-mounted by it.
  const css = $derived(islandCSS(theme));

  // Hydration keeps the server's text of an `{@html}` block, here the default theme on a shared link;
  // rendering the block again after mount puts the real one in.
  let mounted = $state(false);
  onMount(() => {
    mounted = true;
  });

  // What a chart's colours come from. Set once the DOM is up to date, so the theme CSS is already on the
  // page when the charts it re-keys read it.
  let paint = $state('');
  $effect(() => {
    const next = JSON.stringify([toThemeOptions(theme).presets, theme.preset, theme.base]);
    if (mounted) void tick().then(() => (paint = next));
  });

  // Fonts picked from the curated list load live from Google Fonts (once each).
  $effect(() => {
    for (const stack of [theme.fonts.body, theme.fonts.display, theme.fonts.mono]) {
      const family = familyOf(stack);
      if (family) void loadFont(family);
    }
  });
</script>

<!-- In the stage, not in `svelte:head`: Astro's island SSR drops head content, which left the
     server-rendered preview with no theme CSS at all until hydration. -->
{#key mounted}
  {@html `<style data-te-island>${css}</style>`}
{/key}

<div class="ts-stage" data-compare={compare ? '' : undefined}>
  <div class="ts-grid">
    {#each schemes as scheme (scheme)}
      <figure class="ts-device" style={width === 'fit' ? undefined : `--ts-w:${width}px`}>
        <div class="ts-frame" data-fit={width === 'fit' ? '' : undefined}>
          <!-- The island re-derives every token from its own attributes: nothing here reaches the page. -->
          <div
            class="{ISLAND} te-island ts-island"
            data-ca-tokens
            data-theme-scope={scheme === 'page' ? undefined : scheme}
            data-preset={theme.preset}
            data-style={theme.surface}
            data-ca-look={theme.look ? 'on' : 'off'}
            data-testid="te-island"
          >
            <!-- Charts are canvas: they read tokens from this island, not from <html>. -->
            <ChartScope>
              {#if screen === 'dashboard'}<Dashboard {paint} hero={composed?.hero} chart={composed?.chart} />{:else if Current}<Current />{/if}
            </ChartScope>
          </div>
        </div>
        {#if compare || width !== 'fit'}
          <figcaption class="ts-caption">
            {#if compare}<span class="ts-caption__scheme">{scheme === 'light' ? 'Light' : 'Dark'}</span>{/if}
            <span>{width === 'fit' ? 'Fit' : `${width} px`}</span>
          </figcaption>
        {/if}
      </figure>
    {/each}
  </div>
</div>

<style>
  .ts-stage {
    container-type: inline-size;
    container-name: ts-stage;
    min-width: 0;
    width: 100%;
  }
  .ts-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--ca-space-4);
    min-width: 0;
  }
  @container ts-stage (min-width: 900px) {
    .ts-stage[data-compare] .ts-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }

  .ts-device {
    display: grid;
    gap: var(--ca-space-2);
    margin: 0;
    min-width: 0;
  }
  .ts-frame {
    min-width: 0;
    overflow: auto;
    border-radius: var(--ca-radius-lg);
    box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-outline-subtle);
    background: var(--ca-action-hover);
    padding: var(--ca-space-2);
  }
  .ts-frame[data-fit] { padding: 0; }
  .ts-frame:not([data-fit]) > .ts-island {
    width: var(--ts-w);
    max-width: none;
    margin-inline: auto;
  }

  /* A share link whose compiled preview CSS this browser has not seen yet (`scripts/theme-boot.ts`
     sets `data-ts-code` and replays the cache): the server-rendered preview is the default theme, so
     it stays invisible, space reserved, until the studio hydrates with the shared state. */
  :global(html[data-ts-code]:not(:has(#ca-island-boot))) .ts-island { visibility: hidden; }

  .ts-island {
    container-type: inline-size;
    container-name: ts-island;
    min-width: 0;
    box-sizing: border-box;
    background: var(--ca-surface-base);
    color: var(--ca-text-primary);
    font-family: var(--ca-font-sans);
    border-radius: var(--ca-radius-lg);
    overflow: clip;
  }

  /* On a phone the preview is the screen: no frame around it. */
  @media (max-width: 899.98px) {
    .ts-frame, .ts-island { border-radius: 0; box-shadow: none; }
  }

  .ts-caption {
    margin: 0;
    display: flex;
    justify-content: center;
    gap: var(--ca-space-2);
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
    font-variant-numeric: tabular-nums;
  }
  .ts-caption__scheme { font-weight: var(--ca-font-weight-medium, 600); color: var(--ca-text-primary); }
</style>
