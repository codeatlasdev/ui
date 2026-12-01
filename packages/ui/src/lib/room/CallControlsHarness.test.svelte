<script lang="ts">
  import { Mic, MicOff, PhoneOff, Video } from '@lucide/svelte';
  import CallControls from './CallControls.svelte';
  import CallToggle from './CallToggle.svelte';

  let { muted = false, compact = false, onhangup, ontoggle }: {
    muted?: boolean; compact?: boolean; onhangup?: () => void; ontoggle?: (next: boolean) => void;
  } = $props();
  let micOn = $state(true);
  let camOn = $state(false);
</script>

<CallControls>
  <CallToggle icon={micOn && !muted ? Mic : MicOff} label="Microphone" pressed={micOn} {compact}
    onclick={() => { micOn = !micOn; ontoggle?.(micOn); }} />
  <CallToggle icon={Video} label="Camera" pressed={camOn} {compact} onclick={() => (camOn = !camOn)} />
  <CallToggle icon={PhoneOff} label="Leave" danger {compact} onclick={() => onhangup?.()} />
</CallControls>
