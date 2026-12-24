<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import { CircleAlert, CircleCheck, Info, TriangleAlert } from '@lucide/svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import '../bare-button.css';
  import { routed } from '../../utils/route-link.js';

  interface Part {
    text: string;
    /** Color and icon of a fact that needs a look. */
    tone?: 'info' | 'success' | 'warning' | 'error';
    /** The fact links to the rows behind it. */
    href?: string;
    onclick?: (event: MouseEvent) => void;
  }

  /**
   * SummaryLine: one line of linked facts above a list or on a dashboard ("Today: 12 overdue, 8 from one
   * customer"), a "since your last visit" strip. Each part may link to the filtered rows. With no parts and
   * no `empty` it renders nothing. For one severity in a box use `Alert`. Other attributes go to the root `<p>`.
   */
  interface Props extends Omit<HTMLAttributes<HTMLParagraphElement>, 'class' | 'children' | 'aria-busy'> {
    /** Starts the sentence: "Today". */
    lead?: string;
    parts: Part[];
    /** A placeholder one line tall. */
    loading?: boolean;
    /** Said when there are no parts. */
    empty?: string;
    class?: string;
  }

  let { lead, parts, loading = false, empty, class: className = '', ...rest }: Props = $props();
  const ICONS = { info: Info, success: CircleCheck, warning: TriangleAlert, error: CircleAlert };
</script>

{#if loading || parts.length || empty}
  <p {...rest} class="ca-summary-line {className}" aria-busy={loading ? 'true' : undefined}>
    {#if loading}
      <span class="ca-summary-line__bone" aria-hidden="true">&nbsp;</span>
    {:else if !parts.length}
      {empty}
    {:else}
      {#if lead}<span class="ca-summary-line__lead">{lead}<span class="ca-sr-only">: </span></span>{/if}
      {#each parts as part, i (i)}
        {@const Icon = part.tone && Object.hasOwn(ICONS, part.tone) ? ICONS[part.tone] : undefined}
        <span class="ca-summary-line__part" data-tone={part.tone}>
          {#if Icon}<Icon size={14} aria-hidden="true" />{/if}
          {#if part.href !== undefined}
            <a class="ca-summary-line__link" href={linkUrl(part.href, 'SummaryLine')} onclick={routed(part.onclick)}>{part.text}</a>
          {:else if part.onclick}
            <button type="button" class="ca-summary-line__link ca-x-bare-button" onclick={part.onclick}>{part.text}</button>
          {:else}
            {part.text}
          {/if}{#if i < parts.length - 1}<span class="ca-sr-only">, </span>{/if}
        </span>
      {/each}
    {/if}
  </p>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-summary-line {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: var(--ca-space-3);
      min-height: var(--ca-space-6);
      margin: 0;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
    }
    .ca-summary-line__lead { font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
    /* A part wraps as a whole. */
    .ca-summary-line__part { display: inline-flex; align-items: center; gap: var(--ca-space-1); min-height: var(--ca-space-6); max-width: 100%; }
    [data-tone='info'] { color: var(--ca-semantic-info-fg, color-mix(in oklab, var(--ca-semantic-info) 65%, var(--ca-text-primary))); }
    [data-tone='success'] { color: var(--ca-semantic-success-fg, color-mix(in oklab, var(--ca-semantic-success) 65%, var(--ca-text-primary))); }
    [data-tone='warning'] { color: var(--ca-semantic-warning-fg, color-mix(in oklab, var(--ca-semantic-warning) 65%, var(--ca-text-primary))); }
    [data-tone='error'] { color: var(--ca-semantic-error-fg, color-mix(in oklab, var(--ca-semantic-error) 65%, var(--ca-text-primary))); }
    .ca-summary-line__link { display: inline-flex; align-items: center; min-height: var(--ca-space-6); padding: 0; color: inherit; font: inherit; text-align: start; text-decoration: underline; }
    .ca-summary-line__bone { width: var(--ca-space-24); border-radius: var(--ca-radius-sm); background: var(--ca-action-hover); }
}
</style>
