<script lang="ts">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { pageLoad } from '../../i18n/groups/pageLoad.js';
  import { announce } from '../../utils/announce.js';
  import Button from '../Button/Button.svelte';
  const t = useMessages(pageLoad);

  /** Under the end of a FeedList whose next page did not come: why, and the button that asks again. */
  let { failed, onload }: { failed: boolean; onload: () => void } = $props();

  $effect(() => {
    if (failed) announce(t().pageLoad.failed);
  });
</script>

<div class="ca-feed-list__more">
  {#if failed}<span>{t().pageLoad.failed}</span>{/if}
  <Button size="sm" variant="outlined" onclick={onload}>{failed ? t().pageLoad.retry : t().pageLoad.more}</Button>
</div>
