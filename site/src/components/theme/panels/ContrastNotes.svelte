<script lang="ts">
  // The contrast check in words, with the numbers one press away.
  import { Accordion, AccordionItem, Alert } from '@codeatlasdev/ui';
  import { contrastWords } from '../studio-name';
  import { contrastReport, engineIssues } from '../studio-output';
  import type { StudioState } from '../studio-state';

  interface Props {
    theme: StudioState;
    /** The scheme on screen. */
    scheme: 'light' | 'dark';
  }
  let { theme, scheme }: Props = $props();

  const report = $derived(contrastReport(theme));
  const faint = $derived(contrastWords(report, scheme));
  const shown = $derived(report.filter((f) => f.scheme === scheme));
  const issues = $derived(engineIssues(theme));
</script>

{#if faint.length || issues.length}
  <Alert severity="warning" title="Some of this is hard to read">
    <ul class="ts-notes">
      {#each faint as line (line)}<li>{line}</li>{/each}
      {#each issues as i (i.message)}<li>{i.message}</li>{/each}
    </ul>
  </Alert>
{:else}
  <p class="ts-ok">Text, buttons and field edges are easy to read in {scheme} mode.</p>
{/if}
<Accordion type="single">
  <AccordionItem value="numbers" title="Contrast numbers">
    <ul class="ts-numbers">
      {#each shown as f (f.label)}
        <li><span>{f.label}</span><span class="ts-ratio">{f.ratio.toFixed(1)}:1 {f.pass ? 'passes' : 'fails'}</span></li>
      {/each}
    </ul>
  </AccordionItem>
</Accordion>

<style>
  .ts-ok { margin: 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
  .ts-notes { margin: 0; padding-inline-start: var(--ca-space-4); }
  .ts-numbers { display: grid; gap: var(--ca-space-2); margin: 0; padding: 0; list-style: none; font-size: var(--ca-font-size-body2); }
  .ts-numbers li { display: flex; justify-content: space-between; gap: var(--ca-space-3); }
  .ts-ratio { font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--ca-text-secondary); }
</style>
