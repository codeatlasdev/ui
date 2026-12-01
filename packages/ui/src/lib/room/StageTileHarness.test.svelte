<script lang="ts">
  import StageTile from './StageTile.svelte';

  interface Props {
    name?: string;
    speaking?: boolean;
    muted?: boolean;
    deafened?: boolean;
    live?: boolean;
    video?: boolean;
    announceSpeaking?: boolean;
    onfullscreen?: (el: HTMLElement) => void;
    onpip?: (video: HTMLVideoElement | null) => void;
  }
  let { name = 'Ana', video = true, ...rest }: Props = $props();
</script>

<div style="width:320px;height:180px">
  <StageTile {name} {video} {...rest}>
    {#snippet media()}<video muted aria-hidden="true"></video>{/snippet}
  </StageTile>
</div>
