<script lang="ts">
  import SceneHost from './SceneHost.svelte';

  let { load, hold, ctl, holdDelay, allow = true, rootMargin = '0px', offset = 0, label }: {
    load: () => Promise<unknown>;
    hold?: boolean;
    ctl?: { hold?: boolean; allow?: boolean };
    holdDelay?: number;
    allow?: boolean;
    rootMargin?: string;
    offset?: number;
    label?: string;
  } = $props();
</script>

<div style="height:{offset}px"></div>
<div style="width:120px;height:120px">
  <SceneHost scene={load as never} hold={ctl ? ctl.hold : hold} {holdDelay} allow={ctl?.allow ?? allow} {rootMargin} sceneProps={{ label }}>
    {#snippet fallback()}<span data-testid="fallback">static</span>{/snippet}
  </SceneHost>
</div>
<div style="height:3000px"></div>
