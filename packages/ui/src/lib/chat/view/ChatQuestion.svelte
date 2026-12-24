<script lang="ts">
  import { type Snippet, tick } from 'svelte';
  import { FileText, Pencil } from '@lucide/svelte';
  import { safeHref } from '../../components/Chat/chat.js';
  import IconButton from '../../components/Button/IconButton.svelte';
  import { agentExtra } from '../../i18n/groups/agentExtra.js';
  import { agentChat } from '../../i18n/groups/agentChat.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { textOf } from '../reducer.js';
  import { imageViewer, turnEditor } from './parts.js';
  import type { AgentChatController, ChatTurn, ContentPart } from '../types.js';

  /** The person's message: text, attachments and editing it. */
  let { chat, turn, custom }: {
    chat: AgentChatController;
    turn: ChatTurn;
    custom?: Snippet<[ChatTurn, Snippet]>;
  } = $props();

  const t = useMessages(agentChat);
  const x = useMessages(agentExtra);
  let shown = $state<{ src: string; alt: string }>();

  const files = $derived(Array.isArray(turn.question?.content) ? (turn.question.content as ContentPart[]).filter((p) => p.type !== 'text') : []);
  const srcOf = (p: ContentPart) => {
    if (p.type === 'text') return undefined;
    if (p.source.type === 'url') return safeHref(p.source.value);
    return /^image\/(png|jpe?g|gif|webp)$/.test(p.source.mimeType) ? `data:${p.source.mimeType};base64,${p.source.value}` : undefined;
  };

  let editing = $state(false);
  let editButton = $state<HTMLElement>();
  const editable = $derived(!!turn.question && chat.canRegenerate(turn.id));
  function edit() {
    turnEditor.load();
    editing = true;
  }
  async function stopEditing() {
    editing = false;
    await tick();
    editButton?.querySelector('button')?.focus();
  }
  function save(text: string) {
    editing = false;
    chat.edit(turn.id, text);
  }
</script>

{#snippet questionBody()}
  {#if files.length}
    <ul class="ca-turn__files">
      {#each files as file, i (i)}
        {@const src = srcOf(file)}
        <li>
          {#if file.type === 'image' && src}
            <button type="button" class="ca-turn__open" aria-label={x().agentExtra.openImage(file.metadata?.name ?? '')} onclick={() => { imageViewer.load(); shown = { src, alt: file.metadata?.name ?? '' }; }}>
              <img class="ca-turn__image" {src} alt="" />
            </button>
          {:else}<FileText size={16} aria-hidden="true" /> {file.metadata?.name ?? file.type}{/if}
        </li>
      {/each}
    </ul>
  {/if}
  {textOf(turn.question)}
{/snippet}

  {#if turn.question}
    <div class="ca-turn__question">
      <span class="ca-sr-only">{t().agentChat.you}: </span>
      {#if editing && turnEditor.current}
        <turnEditor.current initial={textOf(turn.question)} onsave={save} oncancel={stopEditing} />
      {:else}
        <div class="ca-turn__bubble">
          {#if custom}{@render custom(turn, questionBody)}{:else}{@render questionBody()}{/if}
        </div>
        {#if editable}
          <span bind:this={editButton} class="ca-turn__edit">
            <IconButton size="sm" variant="ghost" tone="neutral" aria-label={t().agentChat.edit} onpointerenter={turnEditor.load} onclick={edit}><Pencil size={14} /></IconButton>
          </span>
        {/if}
      {/if}
    </div>
  {/if}


{#if shown && imageViewer.current}
  <imageViewer.current src={shown.src} alt={shown.alt} onclose={() => (shown = undefined)} />
{/if}
