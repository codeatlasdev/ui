<script lang="ts">
  /** Internal: the problems that block publishing, each a button that takes the person to its block. */
  import { content } from '../i18n/groups/content.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import type { BlockIssue } from './blocks.js';

  interface Props {
    issues: readonly BlockIssue[];
    typeName: (type: string) => string;
    issueText: (issue: BlockIssue) => string;
    onpick: (id: string) => void;
  }
  let { issues, typeName, issueText, onpick }: Props = $props();
  const t = useMessages(content);
</script>

<div role="group" aria-label={t().content.issuesTitle(issues.length)} class="ca-block-editor__issues">
  <p class="ca-block-editor__issues-title">{t().content.issuesTitle(issues.length)}</p>
  <ul>
    {#each issues as i, n (n)}
      <li><button type="button" class="ca-block-editor__issue" onclick={() => onpick(i.id)}>{t().content.issueIn(typeName(i.type), i.index + 1, issueText(i))}</button></li>
    {/each}
  </ul>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-block-editor__issues { padding: var(--ca-space-3) var(--ca-space-4); border-radius: var(--ca-radius-md); background: color-mix(in oklab, var(--ca-semantic-warning) 10%, var(--ca-surface-raised)); }
  .ca-block-editor__issues-title { margin: 0 0 var(--ca-space-1); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  .ca-block-editor__issues ul { margin: 0; padding-left: var(--ca-space-4); }
  .ca-block-editor__issue {
    box-sizing: border-box;
    min-height: var(--ca-touch-target);
    display: inline-flex;
    align-items: center;
    padding: 0;
    border: 0;
    background: transparent;
    text-align: start;
    color: var(--ca-text-primary);
    text-decoration: underline;
    text-underline-offset: calc(var(--ca-space-1) * 0.75);
  }
}
</style>
