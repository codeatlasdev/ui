<script lang="ts">
  import { untrack } from 'svelte';
  import type { ComponentProps } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { releaseNotes } from '../../i18n/groups/releaseNotes.js';
  import Button from '../Button/Button.svelte';
  import Dialog from '../Dialog/Dialog.svelte';
  import ReleaseTimeline from './ReleaseTimeline.svelte';
  import { markSeen, readSeen, type ReleaseNote, unseenReleases } from './release-notes.js';

  /** Other attributes go to the root `<Dialog>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof Dialog>, 'releases' | 'storageKey' | 'seen' | 'open' | 'auto' | 'max' | 'title' | 'onseen' | 'size' | 'children' | 'class'> {
    /** All the releases, in any order. The modal lists those newer than the version the person last closed. */
    releases: ReleaseNote[];
    /** Where the last seen version is kept (`localStorage`). Default `ca-whats-new`. */
    storageKey?: string;
    /** The last seen version from your server, `null` when never seen: it replaces `localStorage`. Render it once the saved value is loaded. */
    seen?: string | null;
    /** Open it by hand (a "What's new" link). Bindable. It shows the unseen releases, or the latest ones when none is. */
    open?: boolean;
    /** Open by itself on mount, or when `seen` changes, if a release is unseen. Default true. */
    auto?: boolean;
    /** Most releases listed at once. Default 3. */
    max?: number;
    title?: string;
    /** Called with the newest version listed, when the modal closes and it is marked as seen. */
    onseen?: (version: string) => void;
  }

  let { releases, storageKey = 'ca-whats-new', seen, open = $bindable(false), auto = true, max = 3, title, onseen, ...rest }: Props = $props();

  const t = useMessages(releaseNotes);
  // Fixed when it opens: closing marks everything seen, and the list must not empty while it fades out.
  let shown = $state<ReleaseNote[]>([]);
  let wasOpen = false;

  const lastSeen = () => (seen === undefined ? readSeen(storageKey) : (seen ?? undefined));

  // The first open on mount (the server renders it closed).
  $effect(() => {
    if (!untrack(() => auto)) return;
    if (unseenReleases(releases, lastSeen(), max).length) open = true;
  });

  $effect(() => {
    if (open && !wasOpen) {
      const unseen = untrack(() => unseenReleases(releases, lastSeen(), max));
      shown = unseen.length ? unseen : untrack(() => unseenReleases(releases, undefined, max));
    } else if (!open && wasOpen && shown[0]) {
      if (untrack(() => seen) === undefined) markSeen(storageKey, shown[0].version);
      onseen?.(shown[0].version);
    }
    wasOpen = open;
  });
</script>

<Dialog {...rest} bind:open title={title ?? t().releaseNotes.whatsNew} size="md">
  <ReleaseTimeline releases={shown} headingLevel={3} />
  {#snippet actions()}
    <Button onclick={() => (open = false)}>{t().releaseNotes.gotIt}</Button>
  {/snippet}
</Dialog>
