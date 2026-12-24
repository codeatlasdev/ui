<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import MentionField from './MentionField.svelte';
  import type { Mention } from './mentions.js';

  let { onstate, ...props }: Omit<ComponentProps<typeof MentionField>, 'value' | 'mentions'> & { onstate: (s: { value: string; mentions: Mention[] }) => void } = $props();
  let value = $state('');
  let mentions = $state<Mention[]>([]);
  $effect(() => onstate({ value, mentions: $state.snapshot(mentions) }));
</script>

<MentionField {...props} bind:value bind:mentions />
