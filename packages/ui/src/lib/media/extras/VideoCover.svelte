<script lang="ts">
  /**
   * VideoCover: a scrim with a play button and the video's title until the first play, with the player's controls out
   * of the way. A child of the player; pass your own cover as its content and call `play` from a button in it:
   *
   *   <VideoPlayer {src} {title}><VideoCover {title} /></VideoPlayer>
   */
  import { Play } from '@lucide/svelte';
  import { tick, type Snippet } from 'svelte';
  import { videoPlayer } from '../../i18n/groups/videoPlayer.js';
  import { useMessages } from '../../i18n/state.svelte.js';

  interface Props {
    /** The video's name, drawn under the button and in its name. */
    title?: string;
    /** Your own cover, in place of the button and the title. */
    children?: Snippet<[() => void]>;
  }

  let { title, children }: Props = $props();
  const t = useMessages(videoPlayer);
  let started = $state(false);
  let player: Element | null = null;
  const button = () => player?.querySelector<HTMLButtonElement>('.ca-video__play');

  /** Stays in the page while the cover comes and goes: it follows the video. */
  function follow(node: HTMLElement) {
    player = node.closest('.ca-video');
    const video = player?.querySelector('video');
    const on = async () => {
      const held = node.parentElement?.contains(document.activeElement) && document.activeElement?.closest('.ca-video__cover');
      started = true;
      await tick();
      // The control that was pressed is gone: keyboard users stay in the player.
      if (held) button()?.focus();
    };
    const off = () => (started = false);
    video?.addEventListener('play', on);
    video?.addEventListener('emptied', off);
    return () => {
      video?.removeEventListener('play', on);
      video?.removeEventListener('emptied', off);
    };
  }
  const play = () => button()?.click();
</script>

<span hidden {@attach follow}></span>
{#if !started}
  <div class="ca-video__cover">
    {#if children}
      {@render children(play)}
    {:else}
      <button type="button" class="ca-video__cover--default" aria-label={title ? t().videoPlayer.card(title, '') : t().videoPlayer.play} onclick={play}>
        <span class="ca-video__play-icon" aria-hidden="true"><Play size={28} /></span>
        {#if title}<span class="ca-video__cover-title" aria-hidden="true">{title}</span>{/if}
      </button>
    {/if}
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-video__cover { position: absolute; inset: 0; display: grid; }
    :global(.ca-video:has(.ca-video__cover) :is(.ca-video__bar, .ca-video__play)) { display: none; }
    .ca-video__cover--default {
      display: grid;
      place-content: center;
      justify-items: center;
      gap: var(--ca-space-3);
      padding: var(--ca-space-4);
      border: 0;
      background: color-mix(in oklab, var(--ca-video-bg) 45%, transparent);
      color: var(--ca-video-fg);
      font: inherit;
    }
    .ca-video__cover-title { font-size: var(--ca-font-size-body1); font-weight: var(--ca-font-weight-semibold); text-align: center; text-wrap: balance; }
}
</style>
