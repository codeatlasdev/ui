<script lang="ts">
  import {
    Button,
    ComposerReply,
    EmojiButton,
    groupMessages,
    IconButton,
    MessageComposer,
    MessageRow,
    TypingIndicator,
    VirtualList,
    type VirtualListHandle,
  } from '@codeatlasdev/ui';
  import { ArrowDown, CornerUpLeft } from '@lucide/svelte';

  type Reaction = { emoji: string; count: number; mine: boolean };
  type Msg = { id: number; author: string; at: number; text: string; replyTo?: number; reactions: Reaction[] };

  const PEOPLE = ['Ana', 'Bruno', 'Caio', 'Dani', 'Edu'];
  const LINES = [
    'Deploy is out, watching the dashboards.',
    'Can someone review the pricing page copy?',
    'The new build is 12% smaller.',
    'Lunch at 12:30?',
    'Fixed the flaky test, it was a real timer.',
    'Customer asked about the export format again.',
    'I will write that up in the doc today.',
    'Standup moved to 10:15.',
    'Merged. Thanks for the quick review!',
    'Heads up: the staging database resets at midnight.',
  ];
  // Ten thousand messages over about forty days, deterministic so the demo always looks the same.
  const START = Date.UTC(2026, 9, 1, 12);
  let seed = 7;
  const next = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  let t = START;
  const history: Msg[] = Array.from({ length: 10_000 }, (_, i) => {
    t += next() < 0.04 ? (6 + next() * 14) * 3_600_000 : next() * 6 * 60_000;
    const mine = next() < 0.08;
    return {
      id: i + 1,
      author: PEOPLE[Math.floor(next() * PEOPLE.length)],
      at: t,
      text: LINES[(i * 7 + Math.floor(next() * 4)) % LINES.length],
      replyTo: i > 30 && next() < 0.06 ? i - Math.floor(next() * 25) : undefined,
      reactions: next() < 0.1 ? [{ emoji: '👍', count: 1 + Math.floor(next() * 4), mine }] : [],
    };
  });

  let messages = $state.raw<Msg[]>(history);
  let list = $state<VirtualListHandle>();
  let atBottom = $state(true);
  let unseen = $state(0);
  let lastRead = $state(history.length - 6);
  const firstUnread = $derived(messages.find((m) => m.id > lastRead)?.id);

  const rows = $derived(groupMessages(messages, { author: (m) => m.author, time: (m) => m.at }));
  const byId = $derived(new Map(messages.map((m) => [m.id, m])));
  const day = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'short', day: 'numeric' });
  const clock = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' });

  const showSeparator = (prev: (typeof rows)[number] | undefined, row: (typeof rows)[number]) => row.dayStart || row.item.id === firstUnread;

  function toggle(msg: Msg, emoji: string) {
    messages = messages.map((m) => {
      if (m.id !== msg.id) return m;
      const have = m.reactions.find((r) => r.emoji === emoji);
      const reactions = have
        ? have.mine
          ? m.reactions.map((r) => (r === have ? { ...r, count: r.count - 1, mine: false } : r)).filter((r) => r.count > 0)
          : m.reactions.map((r) => (r === have ? { ...r, count: r.count + 1, mine: true } : r))
        : [...m.reactions, { emoji, count: 1, mine: true }];
      return { ...m, reactions };
    });
  }

  let replying = $state<Msg | null>(null);
  let text = $state('');
  async function send(body: string) {
    const id = messages.length + 1;
    messages = [...messages, { id, author: 'You', at: Date.now(), text: body, replyTo: replying?.id, reactions: [] }];
    replying = null;
    lastRead = id;
    unseen = 0;
    await list?.scrollToBottom();
  }

  function onbottom(b: boolean) {
    atBottom = b;
    if (b) {
      unseen = 0;
      lastRead = messages.at(-1)?.id ?? lastRead;
    }
  }
  function receive() {
    const id = messages.length + 1;
    messages = [...messages, { id, author: 'Bruno', at: Date.now(), text: 'Just landed: a new message from the team.', reactions: [] }];
    if (!atBottom) unseen += 1;
  }
</script>

<div class="chat">
  <div class="log">
    <VirtualList
      bind:this={list}
      items={rows}
      getKey={(r) => r.item.id}
      label="Team channel"
      height="100%"
      estimateSize={(r) => (r.compact ? 32 : 60) + (r.dayStart ? 36 : 0)}
      measureAhead={2}
      separated={showSeparator}
      stickySeparators
      onatbottomchange={onbottom}
    >
      {#snippet separator(_prev, row)}
        {#if row.item.id === firstUnread && !row.dayStart}
          <div class="divider unread"><span>New messages</span></div>
        {:else}
          <div class="divider"><span>{day.format(row.item.at)}</span></div>
        {/if}
      {/snippet}
      {#snippet item(row)}
        {@const m = row.item}
        {@const original = m.replyTo ? byId.get(m.replyTo) : undefined}
        <MessageRow
          author={m.author}
          time={clock.format(m.at)}
          datetime={new Date(m.at).toISOString()}
          compact={row.compact}
          highlighted={false}
          reactions={m.reactions}
          onreact={(emoji) => toggle(m, emoji)}
          onaddreaction={(pick) => toggle(m, pick.emoji)}
          onreplyclick={original ? () => list?.scrollToKey(original.id, { align: 'center', highlight: true }) : undefined}
        >
          {#snippet avatar()}<span class="avatar" aria-hidden="true">{m.author[0]}</span>{/snippet}
          {#snippet reply()}{#if original}{original.author}: {original.text}{/if}{/snippet}
          {#snippet actions()}
            <IconButton aria-label="Reply" size="sm" variant="ghost" tone="neutral" onclick={() => (replying = m)}><CornerUpLeft size={16} /></IconButton>
            <EmojiButton size="sm" onpick={(pick) => toggle(m, pick.emoji)} />
          {/snippet}
          {m.text}
        </MessageRow>
      {/snippet}
    </VirtualList>
    {#if !atBottom}
      <div class="jump">
        <Button size="sm" onclick={() => list?.scrollToBottom({ smooth: true })}>
          {#snippet leading()}<ArrowDown size={16} />{/snippet}
          {unseen > 0 ? `${unseen} new` : 'Jump to latest'}
        </Button>
      </div>
    {/if}
  </div>
  <TypingIndicator names={[]} />
  <MessageComposer
    bind:value={text}
    onsend={(body) => send(body)}
    onescape={() => (replying = null)}
    draftKey="demo-team-chat"
    placeholder="Message #general"
    banner={replying ? replyBanner : undefined}
  />
  <div class="tools"><Button size="sm" variant="outlined" onclick={receive}>Receive a message</Button></div>
</div>

{#snippet replyBanner()}
  {#if replying}<ComposerReply author={replying.author} onclose={() => (replying = null)}>{replying.text}</ComposerReply>{/if}
{/snippet}

<style>
  .chat { display: flex; flex-direction: column; block-size: 32rem; max-inline-size: 40rem; }
  .log { position: relative; flex: 1; min-block-size: 0; }
  .divider { display: flex; align-items: center; gap: var(--ca-space-3); padding: var(--ca-space-2) var(--ca-space-4); color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
  .divider::before, .divider::after { content: ''; flex: 1; border-block-start: 1px solid var(--ca-outline-subtle); }
  .unread { color: var(--ca-semantic-error); }
  .avatar { display: grid; place-items: center; inline-size: 2.25rem; block-size: 2.25rem; border-radius: var(--ca-radius-pill); background: var(--ca-brand-fill); color: var(--ca-brand-contrast); font-weight: var(--ca-font-weight-semibold); }
  .jump { position: absolute; inset-block-end: var(--ca-space-3); inset-inline: 0; display: flex; justify-content: center; pointer-events: none; }
  .jump :global(button) { pointer-events: auto; }
  .tools { display: flex; justify-content: flex-end; padding: var(--ca-space-1) var(--ca-space-3); }
</style>
