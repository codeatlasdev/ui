<script lang="ts">
  import InlineCitation from '../../components/Chat/InlineCitation.svelte';
  import Markdown from '../../markdown/Markdown.svelte';
  import { citeSources } from '../sources.js';
  import type { TurnSourceItem } from '../types.js';
  import { useReveal } from './reveal.svelte.js';

  /** One text of an answer: revealed at an even pace, its `[#key]` markers as numbered chips. */
  let { text, live, sources, idPrefix, oncite }: {
    text: string;
    live: boolean;
    sources?: readonly TurnSourceItem[];
    idPrefix: string;
    oncite: (n: number) => void;
  } = $props();

  const reveal = useReveal(() => text, () => live);
</script>

<Markdown class="ca-turn__text" source={citeSources(reveal.text, sources, { streaming: live })} size="compact" headingStart={3} streaming={live}>
  {#snippet link({ href, external, children })}
    {@const n = href.startsWith('#ca-cite-') ? Number(href.slice(9)) : 0}
    {#if n && sources?.[n - 1]}
      <InlineCitation {n} title={sources[n - 1]!.title} {idPrefix} onselect={oncite} />
    {:else}
      <a {href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer nofollow' : undefined}>{@render children()}</a>
    {/if}
  {/snippet}
</Markdown>
