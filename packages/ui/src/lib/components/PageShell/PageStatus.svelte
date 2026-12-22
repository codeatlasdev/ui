<script lang="ts">
  // PageShell's row of status chips; keeps one chip's height while the snippet renders nothing (#1068).
  // Internal to PageShell; its classes are PageShell's (page-shell.css).
  import type { Snippet } from 'svelte';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { pageShell } from '../../i18n/groups/pageShell.js';
  import Badge from '../Badge/Badge.svelte';
  const t = useMessages(pageShell);

  let { status, skeleton }: { status?: Snippet; skeleton: number } = $props();
</script>

<div class="ca-page-shell__status" role="group" aria-label={t().pageShell.status} {@attach scrollFocusable()}>
  {#if skeleton > 0}
    {#each { length: skeleton } as _, i (i)}<Badge tone="neutral" size="md" skeleton>{'\u2007'.repeat(10)}</Badge>{/each}
  {:else}
    {@render status?.()}
  {/if}
</div>
