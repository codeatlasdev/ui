<script lang="ts">
  import { documentTabs } from '../../i18n/groups/documentTabs.js';
  import { useMessages } from '../../i18n/state.svelte.js';

  // The rename field of `DocumentTabs`, laid over the tab it renames. It sits outside the tablist: a
  // tablist owns tabs only, so a textbox inside it is invalid ARIA.
  interface Props {
    /** The tab's current name. */
    label: string;
    /** The tab's box, in px from the strip's start edge. */
    x: number;
    width: number;
    /** The new name, or `null` when cancelled. */
    onend: (label: string | null) => void;
  }

  let { label, x, width, onend }: Props = $props();
  const t = useMessages(documentTabs);

  // Enter and the blur that follows it must commit once.
  let ended = false;
  function end(next: string | null) {
    if (ended) return;
    ended = true;
    onend(next);
  }
</script>

<input
  class="ca-doctabs__rename"
  style="--ca-doctab-x: {x}px; --ca-doctab-w: {width}px"
  value={label}
  aria-label={t().documentTabs.rename(label)}
  {@attach (el) => {
    el.focus();
    el.select();
  }}
  onkeydown={(e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      end(e.currentTarget.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      end(null);
    }
  }}
  onblur={(e) => end(e.currentTarget.value)}
/>
