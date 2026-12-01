<script lang="ts">
  import ReleaseTimeline from './ReleaseTimeline.svelte';
  import WhatsNewModal from './WhatsNewModal.svelte';
  import type { ReleaseNote } from './release-notes.js';

  let {
    kind,
    releases,
    storageKey = 'ca-test-seen',
    searchable = false,
    locale,
    seen = [],
  }: {
    kind: 'timeline' | 'modal';
    releases: ReleaseNote[];
    storageKey?: string;
    searchable?: boolean;
    locale?: string;
    seen?: string[];
  } = $props();
</script>

{#if kind === 'timeline'}
  <ReleaseTimeline {releases} {searchable} {locale} />
{:else}
  <WhatsNewModal {releases} {storageKey} onseen={(v) => seen.push(v)} />
{/if}
