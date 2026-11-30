<script lang="ts">
  import { createMenu, MenuHost, type MenuEntry } from '@codeatlasdev/ui';
  import { longpress } from '@codeatlasdev/ui/actions';
  import { Pencil, Reply, Trash2 } from '@lucide/svelte';

  interface Message { id: number; author: string; text: string }
  const messages: Message[] = [
    { id: 1, author: 'Ana', text: 'Can we ship the invoice export on Friday?' },
    { id: 2, author: 'Bruno', text: 'Yes, the CSV part is already merged.' },
    { id: 3, author: 'Ana', text: 'Great, I will write the release note.' },
  ];

  const menu = createMenu();
  let pinned = $state<number[]>([]);
  let last = $state('');

  const actions = (m: Message): MenuEntry[] => [
    { label: 'Reply', icon: Reply, shortcut: 'Mod+R', onselect: () => (last = `Reply to ${m.author}`) },
    { label: 'Edit', icon: Pencil, shortcut: 'Mod+E', onselect: () => (last = `Edit message ${m.id}`) },
    {
      label: 'Pinned',
      checked: pinned.includes(m.id),
      onselect: (on) => (pinned = on ? [...pinned, m.id] : pinned.filter((id) => id !== m.id)),
    },
    {
      label: 'Share',
      children: [
        { label: 'Copy link', onselect: () => (last = `Copied link to ${m.id}`) },
        { label: 'Forward', onselect: () => (last = `Forward ${m.id}`) },
      ],
    },
    { sep: true },
    { label: 'Delete', icon: Trash2, shortcut: 'Delete', variant: 'destructive', onselect: () => (last = `Delete ${m.id}`) },
  ];
</script>

<ul class="msg-list">
  {#each messages as m (m.id)}
    <li
      class="msg"
      oncontextmenu={(e) => menu.open(e, actions(m))}
      use:longpress={{ pointerTypes: ['touch'] }}
      onlongpress={(e) => menu.open(e.detail, actions(m))}
    >
      <span class="msg__text"><strong>{m.author}</strong> {m.text}{pinned.includes(m.id) ? ' (pinned)' : ''}</span>
      <button type="button" class="msg__more" aria-label="Actions for {m.author}'s message {m.id}" onclick={(e) => menu.open(e, actions(m))}>⋯</button>
    </li>
  {/each}
</ul>
<span class="note">{last ? `Last action: ${last}` : 'Right-click, long-press or use the ⋯ button.'}</span>
<MenuHost {menu} />

<style>
  .msg-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ca-space-1); }
  .msg {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ca-space-3);
    padding: var(--ca-space-2) var(--ca-space-3);
    border-radius: var(--ca-radius-sm);
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-primary);
  }
  .msg:hover { background: var(--ca-action-hover); }
  .msg__more {
    border: 0;
    background: transparent;
    color: var(--ca-text-secondary);
    border-radius: var(--ca-radius-sm);
    padding: var(--ca-space-1) var(--ca-space-2);
  }
  .note { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
