<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { room } from '../i18n/groups/room.js';
  import { useMessages } from '../i18n/state.svelte.js';
  const t = useMessages(room);

  /**
   * CallControls: the bar under a stage (#668). Holds `CallToggle` buttons: mic, camera, share, leave.
   *
   * <CallControls>
   *   <CallToggle icon={Mic} label="Microphone" pressed={!muted} onclick={toggleMute} />
   *   <CallToggle icon={PhoneOff} label="Leave" danger onclick={leave} />
   * </CallControls>
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
    /** Accessible name. Default: the localized "Call controls". */
    'aria-label'?: string;
    class?: string;
    children?: Snippet;
  }
  let { 'aria-label': ariaLabel, class: className = '', children, ...rest }: Props = $props();
</script>

<div {...rest} role="group" aria-label={ariaLabel ?? t().room.callControls} class="ca-call-controls {className}">
  {@render children?.()}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-call-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: var(--ca-space-2);
    }
}
</style>
