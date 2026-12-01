<script lang="ts">
  import WorkspaceFrame from './WorkspaceFrame.svelte';

  let { sideOpen: open = false, exits = [], chips = true }: { sideOpen?: boolean; exits?: string[]; chips?: boolean } = $props();
  // svelte-ignore state_referenced_locally
  let sideOpen = $state(open);
</script>

<button type="button" data-testid="trigger">Open editor</button>
<WorkspaceFrame
  label="Editor"
  bind:sideOpen
  onexit={() => exits.push('exit')}
  statusChips={chips ? [{ label: 'Test mode', tone: 'warning', href: '/settings', description: 'Messages are not sent in test mode.' }, { label: 'Stopped', tone: 'error', onclick: () => exits.push('chip') }] : []}
>
  {#snippet barStart()}<span data-testid="start">Journey</span>{/snippet}
  {#snippet barCenter()}<span data-testid="center">Tools</span>{/snippet}
  {#snippet barEnd()}<button type="button">Publish</button>{/snippet}
  {#snippet rail()}<button type="button">Select</button>{/snippet}
  {#snippet side()}<p data-testid="side">Properties</p>{/snippet}
  {#snippet overlay()}<button type="button" data-corner="bottom-end">Zoom</button><button type="button" data-corner="top-start">Layers</button>{/snippet}
  <div data-testid="surface" style="width: 100%; height: 100%">surface</div>
</WorkspaceFrame>
