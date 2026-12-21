<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import { breadcrumb } from '../../i18n/groups/breadcrumb.js';
  import type { Snippet } from 'svelte';
  import { getContext } from 'svelte';
  import { fixedBar } from '../../stores/bar-insets.svelte.js';
  import { PanelLeft } from '@lucide/svelte';
  import type { SidebarState } from '../AppShell/types.js';
  const t = useMessages(appShell, breadcrumb);

  /** Other attributes go to the root `<header>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
    /**
     * The end of the bar: a `LocaleSwitcher`, a primary CTA, a user menu. Stays on the right and
     * shrinks the breadcrumb first, so it fits at 390px. A `NavigationMenu` placed directly here is
     * hidden below 600px (it never fits beside a CTA): give phones the same links in a menu of your own.
     */
    trailing?: Snippet;
    /**
     * Crumb text by full path from the root, without a trailing slash:
     * `{ "/propostas": "Propostas", "/propostas/novo": "Nova proposta" }`. A bare segment key does
     * not match, so the same segment under two parents can read differently. Wins over `resolveSegment`.
     */
    labels?: Record<string, string>;
    /**
     * Names a crumb `labels` does not list, such as a dynamic id (`/propostas/123` → "Proposta").
     * Gets the raw segment, its index and every segment of the path. `undefined` (or `""`) keeps the
     * default: the segment capitalised, `-` read as a space. Links stay the same paths either way.
     */
    resolveSegment?: (segment: string, index: number, segments: string[]) => string | undefined;
    /** Display text role (family, `--ca-display-tracking`) for the current-page crumb. */
    display?:  boolean;
    class?:    string;
  }

  let { trailing, labels, resolveSegment, display = false, class: className = '', ...rest }: Props = $props();

  const shell = getContext<SidebarState>('appshell');

  // Breadcrumb: split pathname into segments, build crumbs
  let crumbs = $derived.by(() => {
    const parts = (shell?.pathname ?? '').replace(/\/$/, '').split('/').filter(Boolean);
    return parts.map((seg, i) => {
      const href = '/' + parts.slice(0, i + 1).join('/');
      return {
        label:
          labels?.[href] ||
          resolveSegment?.(seg, i, parts) ||
          seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, ' '),
        href,
        isLast: i === parts.length - 1,
      };
    });
  });
</script>

<header {...rest} class="ca-site-header {className}" data-ca-blur-layer="mat-regular" {@attach fixedBar('top', { reserve: false })}>
  <div class="ca-site-header__inner">
    <!-- Left: panel toggle + separator + breadcrumb -->
    <div class="ca-site-header__left">
      {#if shell}
        <button
          class="ca-site-header__toggle"
          aria-label={shell.panelOpen ? t().appShell.closeNavigation : t().appShell.openNavigation}
          title={shell.panelOpen ? t().appShell.closeNavigation : t().appShell.openNavigation}
          type="button"
          onclick={() => shell.togglePanel()}
        >
          <PanelLeft size={16} stroke-width={1.8} />
        </button>
        <span class="ca-site-header__sep" aria-hidden="true"></span>
      {/if}

      {#if crumbs.length > 0}
        <nav class="ca-site-header__breadcrumb" aria-label={t().breadcrumb.label}>
          <ol>
            {#each crumbs as crumb}
              <li>
                {#if !crumb.isLast}
                  <a href={crumb.href}>{crumb.label}</a>
                  <span class="ca-site-header__bc-sep" aria-hidden="true">/</span>
                {:else}
                  <span aria-current="page" class={{ 'ca-site-header__current--display': display }}>{crumb.label}</span>
                {/if}
              </li>
            {/each}
          </ol>
        </nav>
      {/if}
    </div>

    <!-- Right: consumer-provided trailing actions -->
    {#if trailing}
      <div class="ca-site-header__trailing">
        {@render trailing()}
      </div>
    {/if}
  </div>
</header>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-site-header {
      position: sticky;
      top: 0;
      z-index: var(--ca-z-sticky);
      flex-shrink: 0;
      width: 100%;
      background: var(--ca-glass-bg);
      /* hairline bottom separator — no border: property */
      box-shadow:
        inset 0 calc(var(--ca-border-width) * -1) 0 var(--ca-outline-subtle),
        var(--ca-shadow-sm);
    }

    .ca-site-header__inner {
      height: var(--ca-header-height);
      display: flex;
      align-items: center;
      gap: 0;
      padding: 0 var(--ca-space-4) 0 var(--ca-space-1);
    }

    .ca-site-header__left {
      display: flex;
      align-items: center;
      gap: var(--ca-space-1);
      flex: 1;
      min-width: 0;
    }

    /* Panel toggle button */
    .ca-site-header__toggle {
      width: var(--ca-control-height);
      height: var(--ca-control-height);
      border-radius: var(--ca-radius-control);
      border: none;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--ca-text-secondary);
      cursor: pointer;
      flex-shrink: 0;
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-site-header__toggle:hover {
      background: var(--ca-action-hover);
      color: var(--ca-text-primary);
    }
    .ca-site-header__toggle { --ca-focus-offset: calc(var(--ca-border-width-focus) * -1); }

    /* Vertical separator */
    .ca-site-header__sep {
      display: block;
      width: var(--ca-border-width);
      height: var(--ca-space-4);
      background: var(--ca-outline-default);
      margin: 0 var(--ca-space-2);
      flex-shrink: 0;
    }

    /* Breadcrumb: one row. A trail too long for the bar shrinks every crumb in proportion to its
       length and cuts it with an ellipsis, so it ends before the trailing actions (#1177). */
    .ca-site-header__breadcrumb {
      min-width: 0;
    }
    .ca-site-header__breadcrumb ol {
      list-style: none;
      display: flex;
      align-items: center;
      gap: var(--ca-space-0-5);
      min-width: 0;
    }
    .ca-site-header__breadcrumb li {
      display: flex;
      align-items: center;
      gap: var(--ca-space-0-5);
      min-width: 0;
    }
    .ca-site-header__breadcrumb a,
    .ca-site-header__breadcrumb span[aria-current] {
      font-size: var(--ca-font-size-body2);
      /* Not 1: the ellipsis needs overflow: hidden, which clips descenders when the line box is
         shorter than the font's ascent plus descent. Centred in the row, so the text does not move. */
      line-height: var(--ca-line-height-snug);
      text-decoration: none;
      white-space: nowrap;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ca-site-header__breadcrumb a {
      color: var(--ca-text-secondary);
      transition: color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-site-header__breadcrumb a:hover { color: var(--ca-text-primary); }
    .ca-site-header__breadcrumb span[aria-current] {
      color: var(--ca-text-primary);
      font-weight: var(--ca-font-weight-medium);
    }
    .ca-site-header__breadcrumb span.ca-site-header__current--display {
      font-family: var(--ca-font-display);
      letter-spacing: var(--ca-display-tracking);
    }
    .ca-site-header__bc-sep {
      flex-shrink: 0;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-hint);
      margin: 0 var(--ca-space-0-5);
    }

    /* Right side */
    .ca-site-header__trailing {
      display: flex;
      align-items: center;
      gap: var(--ca-space-1);
      margin-left: auto;
      flex-shrink: 0;
      min-width: 0;
    }
    /* A navigation menu in trailing cannot fit beside a CTA on a phone: it yields to the consumer's mobile menu. */
    @media (max-width: 599.98px) {
      .ca-site-header__trailing > :global(.ca-navmenu) { display: none; }
    }
}
</style>
