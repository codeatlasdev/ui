<script lang="ts">
  import { onMount } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { shortcut as shortcutGroup } from '../../i18n/groups/shortcut.js';
  import { formatShortcut, isApplePlatform } from '../../utils/shortcut.js';
  import Kbd from '../Kbd/Kbd.svelte';

  /** The shortcut hint of a menu row: platform keycap for the eye, the spoken keys for a screen reader. */
  interface Props {
    /** Platform-neutral spec: `Mod+K`, `Mod+Shift+P`, `Alt+Enter`, `Delete`. */
    keys: string;
  }
  let { keys }: Props = $props();

  const t = useMessages(shortcutGroup);
  // After mount: the server cannot know the platform, and a guess would flip the keycap during hydration.
  let apple = $state(false);
  onMount(() => {
    apple = isApplePlatform();
  });
  const fmt = $derived(formatShortcut(keys, apple, t().shortcut));
</script>

<Kbd class="ca-dropdown-item__shortcut">
  <span aria-hidden="true">{fmt.text}</span><span class="ca-sr-only">{fmt.spoken}</span>
</Kbd>
