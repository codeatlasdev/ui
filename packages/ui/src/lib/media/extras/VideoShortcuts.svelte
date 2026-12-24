<script lang="ts">
  /**
   * VideoShortcuts: `?` inside a `VideoPlayer` lists its keys; Escape or the button closes. A child of the player:
   *
   *   <VideoPlayer {src}><VideoShortcuts /></VideoPlayer>
   */
  import { X } from '@lucide/svelte';
  import { videoKeys } from '../../i18n/groups/videoKeys.js';
  import { videoPlayer } from '../../i18n/groups/videoPlayer.js';
  import { useMessages } from '../../i18n/state.svelte.js';

  const t = useMessages(videoPlayer);
  const k = useMessages(videoKeys);
  const uid = $props.id();
  let from = $state<HTMLElement | null>(null);

  function listen(node: HTMLElement) {
    const player = node.closest<HTMLElement>('.ca-video');
    const toggle = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.defaultPrevented || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (from) close();
      else from = e.target as HTMLElement;
    };
    player?.addEventListener('keydown', toggle);
    return () => player?.removeEventListener('keydown', toggle);
  }
  function close() {
    from?.focus();
    from = null;
  }
  const rows = $derived([
    [k().videoKeys.space, `${t().videoPlayer.play} / ${t().videoPlayer.pause}`],
    ['← →', k().videoKeys.skip],
    ['C', t().videoPlayer.captions],
    ['F', t().videoPlayer.fullscreen],
    ['M', t().videoPlayer.mute],
    ['PgUp PgDn', k().videoKeys.chapters],
    ['?', k().videoKeys.title],
  ]);

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    close();
  }
</script>

<span hidden {@attach listen}></span>
{#if from}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="ca-video__keys" role="group" aria-labelledby="{uid}-t" {onkeydown}>
    <div class="ca-video__keys-head">
      <span id="{uid}-t" class="ca-video__keys-title">{k().videoKeys.title}</span>
      <button type="button" class="ca-video__btn" aria-label={k().videoKeys.close} {@attach (el) => el.focus()} onclick={close}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>
    <dl class="ca-video__keys-list">
      {#each rows as [key, what] (key)}
        <dt><kbd>{key}</kbd></dt>
        <dd>{what}</dd>
      {/each}
    </dl>
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-video__keys {
      position: absolute;
      inset: var(--ca-space-2);
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      overflow: auto;
      padding: var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      background: var(--ca-video-bg);
      color: var(--ca-video-fg);
      font-size: var(--ca-font-size-body2);
    }
    .ca-video__keys-head { display: flex; align-items: center; justify-content: space-between; gap: var(--ca-space-2); }
    .ca-video__keys-title { font-weight: var(--ca-font-weight-semibold); }
    .ca-video__keys-list { display: grid; grid-template-columns: auto 1fr; gap: var(--ca-space-1) var(--ca-space-3); margin: 0; }
    .ca-video__keys-list dd { margin: 0; }
    .ca-video__keys-list kbd { font-family: var(--ca-font-mono); color: var(--ca-video-fg); }
    @media (forced-colors: active) { .ca-video__keys { border: 1px solid CanvasText; background: Canvas; color: CanvasText; } }
}
</style>
