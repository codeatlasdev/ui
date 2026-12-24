<script lang="ts">
  /** Internal: a `MentionField` whose list is the app's variables, after `{{`. Loaded on first use. */
  import MentionField from '../components/Mention/MentionField.svelte';
  import type { ComponentProps } from 'svelte';
  import type { Variable } from '../editor/rich.js';
  import { variableTrigger } from '../editor/variable-trigger.js';
  import { blockFields } from '../i18n/groups/blockFields.js';
  import { useMessages } from '../i18n/state.svelte.js';

  /** `kind`: the block field being written; without it (an email subject) the field is one line. */
  type Props = Omit<ComponentProps<typeof MentionField>, 'triggers'> & { variables: readonly Variable[]; kind?: string };
  let { variables, kind = 'short', ...rest }: Props = $props();
  const lined = $derived(kind === 'text' || kind === 'code');
  const f = useMessages(blockFields);
  const triggers = $derived([variableTrigger(variables, f().blockFields.variables)]);
</script>

<MentionField
  rows={kind === 'code' ? 6 : lined ? 3 : 1}
  resize={lined ? 'vertical' : 'none'}
  onkeydown={(e) => {
    if (!lined && e.key === 'Enter') e.preventDefault();
  }}
  {...rest}
  {triggers}
/>
