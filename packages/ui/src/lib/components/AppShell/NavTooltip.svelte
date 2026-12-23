<script lang="ts">
  // Opt-in: pass `panelItemTooltip={NavTooltip}` to AppShellLayout, which renders it in two places. In a row (`item`): the
  // `shortcut` as a keycap and the `description`, the link's accessible one, a second line where nothing can hover.
  // Beside the rows: the hint on hover and keyboard focus. The label is on the row already and is not repeated.
  import '../Kbd/kbd.css';
  import HintTooltip from './HintTooltip.svelte';
  import type { NavTooltipProps } from './types.js';

  let { item, id, delay = 400 }: NavTooltipProps = $props();

  let dock = $state<HTMLElement | null>(null);
  const text = (el: HTMLElement, part: string) => el.querySelector(part)?.textContent ?? undefined;
</script>

{#if item}
  {#if item.shortcut}<kbd class="ca-kbd ca-nav-item__shortcut" aria-hidden="true">{item.shortcut}</kbd>{/if}
  {#if item.description}<span class="ca-nav-item__description" {id} aria-hidden="true">{item.description}</span>{/if}
{:else}
  <span hidden {@attach (el) => { dock = el.parentElement; }}></span>
  <HintTooltip
    {dock}
    {delay}
    offset={16}
    selector=".ca-nav-item__link[aria-describedby]"
    content={(el) => ({ description: text(el, '.ca-nav-item__description'), shortcut: text(el, '.ca-nav-item__shortcut') })}
  />
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-nav-item__shortcut { flex-shrink: 0; }
    .ca-nav-item__description { display: none; }
    /* Where nothing can hover there is no tooltip: the description is a line under the label. */
    @media (hover: none) {
      .ca-nav-item__shortcut { display: none; }
      :global(.ca-nav-item__link:has(> .ca-nav-item__description)) { flex-wrap: wrap; }
      .ca-nav-item__description {
        display: block;
        flex-basis: 100%;
        padding-inline-start: calc(var(--ca-space-4) + var(--ca-space-2));
        font-size: var(--ca-font-size-caption);
        color: var(--ca-text-hint);
      }
    }
}
</style>
