<script lang="ts">
  /**
   * VersionDiff: what changed between two versions of a block document, block by block. An added block, a
   * removed one, a changed one (its earlier text is shown struck through) and a moved one each say so in
   * words, not only with a colour.
   *
   *   <VersionDiff before={v1.blocks} after={v2.blocks} />
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { content } from '../i18n/groups/content.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { type Block, type BlockDef, type BlockSet, blockText, contentBlocks } from './blocks.js';
  import { diffBlocks } from './diff.js';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    before: readonly Block[];
    after: readonly Block[];
    /** The block types, to read each block's text. Default: the standard set. */
    set?: Pick<BlockSet<Readonly<Record<string, BlockDef>>>, 'schema'>;
    /** Show unchanged blocks too. Default false. */
    showUnchanged?: boolean;
    class?: string;
  }

  let { before, after, set = contentBlocks, showUnchanged = false, class: className = '', ...rest }: Props = $props();

  const t = useMessages(content);
  const entries = $derived(diffBlocks(before, after).filter((e) => showUnchanged || e.status !== 'same'));
  const words = $derived({
    added: t().content.diffAdded,
    removed: t().content.diffRemoved,
    changed: t().content.diffChanged,
    moved: t().content.diffMoved,
    same: t().content.diffSame,
  });
  const typeName = (type: string) => Object.hasOwn(t().content.types, type) ? (t().content.types as Record<string, string>)[type] : type;
  const lines = (b: Block) => blockText(b, set, { callout: t().content.callout });
</script>

<div {...rest} class="ca-version-diff {className}">
  {#if entries.length === 0}
    <p class="ca-version-diff__empty">{t().content.diffEmpty}</p>
  {:else}
    <ol class="ca-version-diff__list" aria-label={t().content.diff}>
      {#each entries as e (e.block.id + e.status)}
        <li class="ca-version-diff__entry" data-status={e.status}>
          <p class="ca-version-diff__head"><span class="ca-version-diff__status">{words[e.status]}</span> <span>{typeName(e.block.type)}</span></p>
          {#if e.status === 'changed' && e.before}
            <del class="ca-version-diff__old"><span class="ca-sr-only">{t().content.diffBefore}: </span>{lines(e.before).join(' · ')}</del>
            <ins class="ca-version-diff__new"><span class="ca-sr-only">{t().content.diffAfter}: </span>{lines(e.block).join(' · ')}</ins>
          {:else}
            <p class="ca-version-diff__text">{lines(e.block).join(' · ')}</p>
          {/if}
        </li>
      {/each}
    </ol>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-version-diff__list { display: flex; flex-direction: column; gap: var(--ca-space-2); margin: 0; padding: 0; list-style: none; }
  .ca-version-diff__entry {
    padding: var(--ca-space-2) var(--ca-space-3);
    border-inline-start: var(--ca-space-1) solid var(--ca-diff-accent, var(--ca-outline-subtle));
    border-radius: var(--ca-radius-sm);
    background: color-mix(in oklab, var(--ca-diff-accent, transparent) 8%, var(--ca-surface-raised));
  }
  .ca-version-diff__entry[data-status='added'] { --ca-diff-accent: var(--ca-semantic-success); }
  .ca-version-diff__entry[data-status='removed'] { --ca-diff-accent: var(--ca-semantic-error); }
  .ca-version-diff__entry[data-status='changed'] { --ca-diff-accent: var(--ca-semantic-warning); }
  .ca-version-diff__entry[data-status='moved'] { --ca-diff-accent: var(--ca-semantic-info); }
  .ca-version-diff__head, .ca-version-diff__text, .ca-version-diff__empty { margin: 0; }
  .ca-version-diff__head { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .ca-version-diff__status { font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  .ca-version-diff__old, .ca-version-diff__new { display: block; }
  .ca-version-diff__old { color: var(--ca-text-secondary); text-decoration: line-through; }
  .ca-version-diff__new { text-decoration: none; color: var(--ca-text-primary); }
  .ca-version-diff__entry[data-status='removed'] .ca-version-diff__text { text-decoration: line-through; }
}
</style>
