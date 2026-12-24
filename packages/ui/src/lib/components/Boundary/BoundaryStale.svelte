<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { boundary } from '../../i18n/groups/boundary.js';
  import { announce } from '../../utils/announce.js';
  import Button from '../Button/Button.svelte';
  const t = useMessages(boundary);
  const locale = useLocale();

  /** Under data that could not be refreshed: how old it is, and a retry. */
  let { since, onretry }: { since?: Date; onretry: () => void } = $props();

  /** The hour alone for today, with the day for anything older. */
  const when = $derived.by(() => {
    if (!since) return '';
    const today = since.toDateString() === new Date().toDateString();
    return new Intl.DateTimeFormat(locale(), { dateStyle: today ? undefined : 'short', timeStyle: 'short' }).format(since);
  });
  const text = $derived(t().boundary.stale(when));
  onMount(() => announce(untrack(() => text)));
</script>

<p class="ca-boundary__stale">
  <span>{text}</span>
  <Button size="sm" variant="ghost" onclick={onretry}>{t().boundary.retry}</Button>
</p>
