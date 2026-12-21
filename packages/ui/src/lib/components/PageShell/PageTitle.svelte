<script lang="ts">
  // PageShell's title block: the <h1> with its count and extras, the subtitle line and the description (a tooltip and
  // accessible description in `compact`). Internal to PageShell; its classes are PageShell's (page-shell.css).
  import type { Snippet } from 'svelte';
  import Badge from '../Badge/Badge.svelte';

  let { id, title, count, titleExtra, display, subtitle, description, compact }: {
    id: string;
    title?: string;
    count?: number | string;
    titleExtra?: Snippet;
    display: boolean;
    subtitle?: string;
    description?: string;
    compact: boolean;
  } = $props();
</script>

{#if title}
  <div class="ca-page-shell__heading">
    <h1 class="ca-page-shell__title ca-sr-only--shell" class:ca-page-shell__title--display={display} {id} aria-label={count !== undefined ? `${title}, ${count}` : undefined} title={compact ? description : undefined} aria-describedby={compact && description ? `${id}-d` : undefined}>{title}</h1>
    {#if count !== undefined}
      <span class="ca-page-shell__count" aria-hidden="true">{#if compact}{count}{:else}<Badge tone="brand" subtle>{count}</Badge>{/if}</span>
    {/if}
    {#if titleExtra}
      <span class="ca-page-shell__extra">{@render titleExtra()}</span>
    {/if}
  </div>
{/if}
{#if subtitle}<p class="ca-page-shell__subtitle">{subtitle}</p>{/if}
{#if description}
  <p class="ca-page-shell__description" class:ca-sr-only={compact} id={compact ? `${id}-d` : undefined}>{description}</p>
{/if}
