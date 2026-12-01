<script lang="ts">
  import { EmojiButton, ReactionBar, type EmojiPick } from '@codeatlasdev/ui';

  let reactions = $state([
    { emoji: '👍', count: 3, mine: true },
    { emoji: '🎉', count: 1, mine: false },
  ]);
  let picked = $state('');

  function toggle(emoji: string, mine: boolean) {
    reactions = reactions
      .map((r) => (r.emoji === emoji ? { ...r, count: r.count + (mine ? -1 : 1), mine: !mine } : r))
      .filter((r) => r.count > 0);
  }
  function add(pick: EmojiPick) {
    picked = pick.name;
    const have = reactions.find((r) => r.emoji === pick.emoji);
    if (have) {
      if (!have.mine) toggle(pick.emoji, false);
    } else reactions = [...reactions, { emoji: pick.emoji, count: 1, mine: true }];
  }
</script>

<div class="wrap">
  <ReactionBar {reactions} ontoggle={toggle} onadd={add} />
  <p class="note">{picked ? `Picked: ${picked}` : 'Press the smiley to react.'}</p>
  <p class="row">Field button: <EmojiButton locale="pt-BR" onpick={(pick) => (picked = pick.name)} /></p>
</div>

<style>
  .wrap { display: flex; flex-direction: column; gap: var(--ca-space-3); min-block-size: 22rem; }
  .note { margin: 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
  .row { display: flex; align-items: center; gap: var(--ca-space-2); margin: 0; }
</style>
