<script lang="ts">
  // PageShell's title block: the <h1> with its count and extras, the subtitle line and the description (a tooltip and
  // accessible description in `compact`). Internal to PageShell; its classes are PageShell's (page-shell.css).
  import type { Snippet } from 'svelte';
  import { ChevronDown } from '@lucide/svelte';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { formatNumber } from '../../utils/format.js';
  import { pageShell } from '../../i18n/groups/pageShell.js';
  import { devWarn } from '../../utils/dev-warn.js';
  import Badge from '../Badge/Badge.svelte';
  import IconButton from '../Button/IconButton.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  const t = useMessages(pageShell);
  const locale = useLocale();

  let { id, title, count, titleExtra, titleMenu, menuLabel, display, subtitle, description, compact, headingClass }: {
    id: string;
    title?: string;
    count?: number | string;
    titleExtra?: Snippet;
    titleMenu?: Snippet;
    menuLabel?: string;
    display: boolean;
    subtitle?: string;
    description?: string;
    compact: boolean;
    /** The class that hides the title on a phone while the shell's bar shows it. */
    headingClass?: string;
  } = $props();
  const counted = $derived(typeof count === 'number' ? formatNumber(count, locale()) : count);
  $effect(() => {
    if (compact && description && description.length > 80)
      devWarn('page-shell-compact-description', `<PageShell density="compact"> description is over 80 characters: it is the title's tooltip, keep it to one short line.`);
  });
</script>

{#if title}
  <div class="ca-page-shell__heading">
    <h1 class={['ca-page-shell__title', headingClass, { 'ca-page-shell__title--display': display }]} {id} aria-label={count !== undefined ? `${title}, ${counted}` : undefined} title={compact ? description : undefined} aria-describedby={compact && description ? `${id}-d` : undefined}>{title}</h1>
    {#if titleMenu}
      <span class="ca-page-shell__title-menu">
        <DropdownMenu align="start">
          {#snippet triggerChild(props)}
            <IconButton {...props} variant="ghost" shape="round" size="sm" aria-label={menuLabel ?? t().pageShell.titleMenu(title)}>
              <ChevronDown size={16} />
            </IconButton>
          {/snippet}
          {@render titleMenu()}
        </DropdownMenu>
      </span>
    {/if}
    {#if count !== undefined}
      <span class="ca-page-shell__count" aria-hidden="true">{#if compact}{counted}{:else}<Badge tone="brand" subtle>{counted}</Badge>{/if}</span>
    {/if}
    {#if titleExtra}
      <span class="ca-page-shell__extra">{@render titleExtra()}</span>
    {/if}
  </div>
{/if}
{#if subtitle}<p class="ca-page-shell__subtitle">{subtitle}</p>{/if}
{#if description}
  <p class={['ca-page-shell__description', { 'ca-sr-only': compact }]} id={compact ? `${id}-d` : undefined}>{description}</p>
{/if}
