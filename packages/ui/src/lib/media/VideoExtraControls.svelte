<script lang="ts">
  /**
   * The volume slider and the picture-in-picture button of `VideoPlayer`, each only when asked for and where the
   * browser can do it (iOS ignores a video's volume). Internal: `VideoPlayer` uses it.
   */
  import { onMount } from 'svelte';
  import { PictureInPicture2 } from '@lucide/svelte';
  import { videoPlayer } from '../i18n/groups/videoPlayer.js';
  import { useMessages } from '../i18n/state.svelte.js';

  interface Props {
    video: HTMLVideoElement | undefined;
    /** 0 to 1; `undefined` shows no slider. */
    volume: number | undefined;
    muted: boolean;
    onvolume: (volume: number) => void;
    pip: boolean;
    disabled: boolean;
    /** Plays the video when it has not loaded yet: there is nothing to float before that. */
    load: () => Promise<void>;
  }

  let { video, volume, muted, onvolume, pip, disabled, load }: Props = $props();

  const t = useMessages(videoPlayer);
  const shown = $derived(muted ? 0 : (volume ?? 0));
  let canVolume = $state(false);
  let canFloat = $state(false);
  let floating = $state(false);

  onMount(() => {
    const probe = document.createElement('video');
    probe.volume = 0.5;
    canVolume = probe.volume === 0.5;
    canFloat = document.pictureInPictureEnabled === true;
  });

  $effect(() => {
    if (!video) return;
    const on = () => (floating = true);
    const off = () => (floating = false);
    const el = video;
    el.addEventListener('enterpictureinpicture', on);
    el.addEventListener('leavepictureinpicture', off);
    return () => {
      el.removeEventListener('enterpictureinpicture', on);
      el.removeEventListener('leavepictureinpicture', off);
    };
  });

  async function toggle() {
    if (!video) return;
    if (document.pictureInPictureElement === video) return void (await document.exitPictureInPicture());
    if (video.readyState < 1) {
      const ready = new Promise((resolve) => video.addEventListener('loadedmetadata', resolve, { once: true }));
      await load();
      if (video.readyState < 1) await ready;
    }
    // Refused (no user activation left, or disabled on the element): the video stays where it is.
    await video.requestPictureInPicture().catch(() => {});
  }
</script>

{#if volume !== undefined && canVolume}
  <input
    type="range"
    class="ca-video__volume"
    min="0"
    max="1"
    step="0.05"
    value={shown}
    aria-label={t().videoPlayer.volume}
    aria-valuetext="{Math.round(shown * 100)}%"
    {disabled}
    oninput={(e) => onvolume(e.currentTarget.valueAsNumber)}
  />
{/if}
{#if pip && canFloat}
  <button type="button" class="ca-video__btn ca-video__pip" aria-label={t().videoPlayer.pictureInPicture} aria-pressed={floating} {disabled} onclick={toggle}>
    <PictureInPicture2 size={20} aria-hidden="true" />
  </button>
{/if}
