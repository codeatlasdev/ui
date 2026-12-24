<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import ExternalLink from '../ExternalLink/ExternalLink.svelte';
  import { type ChatSource, hostOf, safeHref } from './chat.js';
  const t = useMessages(aiChat);

  /**
   * Sources: the numbered list of what an answer drew on. Each row has its number, the title (a link
   * only when the URL is http(s) or relative: a `javascript:` or `data:` URL stays plain text) and the
   * host. External links open in a new tab with `rel="noopener noreferrer"`. Without sources it renders
   * nothing. `InlineCitation` with the same `idPrefix` jumps to a row.
   *
   * Usage:
   *   <Sources sources={[{ title: 'Pricing guide', url: 'https://example.com/pricing' }]} idPrefix={message.id} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-labelledby'> {
    sources: readonly ChatSource[];
    /** Prefix of the row ids, so `InlineCitation` can find them. Use one per message. Default `chat`. */
    idPrefix?: string;
    class?: string;
  }
  let { sources, idPrefix = 'chat', class: className = '', ...rest }: Props = $props();
  const uid = $props.id();
</script>

{#if sources.length > 0}
  <section {...rest} class="ca-sources {className}" aria-labelledby="{uid}-title">
    <p id="{uid}-title" class="ca-sources__title">{t().aiChat.sources.title}</p>
    <ol class="ca-sources__list">
      {#each sources as source, i (i)}
        {@const href = safeHref(source.url)}
        {@const host = hostOf(source.url)}
        <li id="{idPrefix}-source-{i + 1}" class="ca-sources__item" tabindex="-1">
          <span class="ca-sources__n" aria-hidden="true">{i + 1}</span>
          <span class="ca-sources__body">
            {#if href}
              <ExternalLink {href} showIcon={false}>{source.title}</ExternalLink>
            {:else}
              <span class="ca-sources__text">{source.title}</span>
            {/if}
            {#if host}<span class="ca-sources__host">{host}</span>{/if}
          </span>
        </li>
      {/each}
    </ol>
  </section>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-sources { display: flex; flex-direction: column; gap: var(--ca-space-1-5); font-size: var(--ca-font-size-body2); }
    .ca-sources__title { margin: 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-semibold); }
    .ca-sources__list { display: flex; flex-direction: column; gap: var(--ca-space-1); margin: 0; padding: 0; list-style: none; }
    .ca-sources__item { display: flex; gap: var(--ca-space-2); border-radius: var(--ca-radius-sm); }
    .ca-sources__n {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      min-inline-size: var(--ca-sources-n-size, 1.25rem);
      block-size: var(--ca-sources-n-size, 1.25rem);
      border-radius: var(--ca-radius-pill);
      background: var(--ca-action-selected);
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-caption);
    }
    .ca-sources__body { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ca-space-2); min-inline-size: 0; }
    .ca-sources__text { overflow-wrap: anywhere; }
    .ca-sources__host { color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
}
</style>
