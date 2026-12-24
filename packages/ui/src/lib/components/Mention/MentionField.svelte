<script lang="ts" module>
  export type { Mention } from './mentions.js';
</script>

<script lang="ts">
  /**
   * MentionField: a form field with `@mentions` and other suggestions, for a comment box, a post or a note. It is a
   * `TextArea` (label, hint, error, counter, `name`) with the `triggers` of `MessageComposer` and no send button.
   * Typing a trigger opens a list at the caret (arrows, Enter or Tab choose, Escape closes only the list);
   * `mentions` holds the chosen ids with their offsets in `value`, moved by edits before them and dropped when
   * their text is edited. A trigger may be longer than one character: `{{` lists template variables.
   *
   *   <MentionField label="Comment" bind:value bind:mentions maxlength={2000} counter
   *     triggers={[{ char: '@', items: (q) => searchPeople(q) }]} />
   */
  import { untrack, type ComponentProps, type Snippet } from 'svelte';
  import TextArea from '../TextArea/TextArea.svelte';
  import SuggestionList from '../Suggest/SuggestionList.svelte';
  import { FieldSuggestions } from '../Suggest/suggestions.js';
  import { composer as composerMessages } from '../../i18n/groups/composer.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { chain } from '../../utils/chain.js';
  import { uid } from '../../utils/index.js';
  import type { ComposerSuggestion, ComposerTrigger } from '../Chat/composer.js';
  import { type Mention, shiftMentions } from './mentions.js';

  /** Every other `TextArea` prop goes to the field. */
  interface Props extends Omit<ComponentProps<typeof TextArea>, 'class'> {
    /** Autocomplete lists. `items(query)` may be async; match accents and case as your search does. */
    triggers: readonly ComposerTrigger[];
    /** Bindable. What was chosen, with its offsets in `value`. */
    mentions?: Mention[];
    /** At this many mentions no list opens, and the hint says why. */
    maxMentions?: number;
    /** The suggestion row (an avatar, a count). Default: the label, and the hint after it. */
    option?: Snippet<[ComposerSuggestion]>;
    class?: string;
  }

  let {
    triggers,
    value = $bindable(''),
    mentions = $bindable([]),
    maxMentions,
    option,
    description,
    ref = $bindable(null),
    class: className = '',
    rows = 3,
    oninput,
    onkeydown,
    onkeyup,
    onclick,
    onfocus,
    onblur,
    ...rest
  }: Props = $props();

  const t = useMessages(composerMessages);
  const full = $derived(maxMentions !== undefined && mentions.length >= maxMentions);

  // The text and mentions as last seen: an edit moves the offsets; a new `mentions` from outside is taken as given.
  let seen = { value: untrack(() => value), mentions: untrack(() => mentions) };
  $effect.pre(() => {
    const [text, list] = [value, mentions];
    untrack(() => {
      let next = list;
      if (text !== seen.value && list === seen.mentions) {
        const moved = shiftMentions(seen.value, text, list);
        if (moved.length !== list.length || moved.some((m, i) => m.start !== list[i].start)) next = mentions = moved;
      }
      seen = { value: text, mentions: next };
    });
  });

  const list = new FieldSuggestions(uid('mention'), {
    field: () => ref,
    value: () => value,
    triggers: () => (full ? [] : triggers),
    write(text, { item, trigger, start, inserted }) {
      const added = { id: item.id, label: item.label, trigger: trigger.char, start, end: start + inserted.trimEnd().length };
      const next = [...shiftMentions(value, text, mentions), added].sort((a, b) => a.start - b.start);
      seen = { value: text, mentions: next };
      value = text;
      mentions = next;
      oninput?.(text);
    },
  });
</script>

<div class={['ca-mention', className]}>
  <TextArea
    {...rest}
    bind:ref
    bind:value
    {rows}
    description={full ? t().composer.mentionLimit(maxMentions ?? 0) : description}
    aria-autocomplete="list"
    aria-controls={list.open ? list.listId : undefined}
    aria-activedescendant={list.open ? list.optionId(list.hi) : undefined}
    autocomplete="off"
    oninput={(text) => {
      value = text;
      void list.refresh();
      oninput?.(text);
    }}
    onkeydown={(e) => {
      if (!list.keydown(e)) onkeydown?.(e);
    }}
    onkeyup={chain(onkeyup, list.keyup)}
    onclick={chain(onclick, () => void list.refresh())}
    onfocus={chain(onfocus, list.focused)}
    onblur={chain(onblur, list.blurred)}
  />
  <SuggestionList {list} block="ca-mention" field={() => ref} {option} />
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-mention { position: relative; inline-size: 100%; min-inline-size: 0; }
}
</style>
