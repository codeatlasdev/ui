<script lang="ts">
  import { mediaUp, Sheet, Toaster } from '@codeatlasdev/ui';
  import { onMount } from 'svelte';
  import './studio.css';
  import TakePanel from './panels/TakePanel.svelte';
  import PreviewStage from './preview/PreviewStage.svelte';
  import type { ScreenId } from './preview/screens';
  import Dock from './shell/Dock.svelte';
  import StageBar from './shell/StageBar.svelte';
  import SurpriseRow from './shell/SurpriseRow.svelte';
  import ToolPanel from './shell/ToolPanel.svelte';
  import ToolStrip from './shell/ToolStrip.svelte';
  import { type ToolId, TOOLS } from './shell/tools';
  import { createSiteApply } from './site-apply.svelte';
  import { createEditor } from './studio-editor.svelte';

  interface Props {
    /** The site's own default preset id: a custom brand rides on it for "apply to site". */
    sitePreset: string;
  }
  let { sitePreset }: Props = $props();

  const editor = createEditor();
  // Lives here, not in the Take panel: a phone mounts that panel only while its sheet is open (#1783).
  const site = createSiteApply(() => editor.theme, () => sitePreset);

  // The rail's panels only exist at the wide layout: false until measured (the layout itself is CSS).
  let wide = $state(false);
  let studioEl = $state<HTMLElement>();
  // Vertical space above the studio (site header, banners), so it fills exactly the rest of the viewport.
  // `null` until measured: the stylesheet's own default is what the server and the first client frame use.
  let top = $state<number | null>(null);
  /** True on the server and on the first client render, so hydration adopts the server's nodes. */
  const showRail = $derived(!editor.ready || wide);

  let tool = $state<ToolId>('colour');
  let sheet = $state<ToolId | 'take' | null>(null);
  let screen = $state<ScreenId>('dashboard');
  let width = $state<'390' | '768' | '1280' | 'fit'>('fit');
  let compare = $state(false);
  // The phone's dock: one row while the preview is read.
  let folded = $state(false);
  let read = 0;
  function onscroll(e: Event) {
    const at = (e.currentTarget as HTMLElement).scrollTop;
    if (at > read + 8) folded = true;
    read = at;
  }

  const title = $derived(sheet === 'take' ? 'Get your theme' : TOOLS.find((t) => t.id === sheet)?.title);

  onMount(() => {
    // A phone held sideways has no room for two rows over the preview.
    folded = innerHeight < 512;
    const mq = matchMedia(mediaUp('md'));
    const measure = () => {
      if (studioEl) top = Math.max(0, Math.round(studioEl.getBoundingClientRect().top + scrollY));
    };
    const sync = () => {
      wide = mq.matches;
      if (wide && sheet !== 'take') sheet = null;
      measure();
    };
    sync();
    mq.addEventListener('change', sync);
    addEventListener('resize', measure);
    return () => {
      mq.removeEventListener('change', sync);
      removeEventListener('resize', measure);
    };
  });
</script>

<Toaster />

<!-- One layout at every width, the same on the server and on the first client render: CSS shows the
     rail on a wide screen and the dock on a phone. -->
<div class="ts-studio" data-testid="theme-studio" bind:this={studioEl} style={top === null ? undefined : `--ts-top:${top}px`}>
  <section class="ts-rail" aria-label="Controls">
    {#if showRail}
      <div class="ts-rail__head"><SurpriseRow {editor} onthemes={() => (tool = 'themes')} /></div>
      <ToolStrip active={tool} onpick={(id) => (tool = id)} />
      <div><ToolPanel {tool} {editor} onfields={() => (screen = 'settings')} /></div>
    {/if}
  </section>

  <section class="ts-main" aria-label="Preview">
    <StageBar bind:screen bind:width bind:compare ontake={() => (sheet = 'take')} />
    <div class="ts-main__screen" {onscroll}>
      <PreviewStage theme={editor.theme} {screen} width={!wide || width === 'fit' ? 'fit' : (Number(width) as 390 | 768 | 1280)} compare={wide && compare} />
    </div>
  </section>

  <Dock {editor} bind:folded open={sheet === 'take' ? null : sheet} onopen={(id) => (sheet = id)} />

  {#if editor.ready}
    <Sheet bind:open={() => sheet !== null, (open) => { if (!open) sheet = null; }} {title} class="ts-sheet ts-sheet--{sheet === 'take' ? 'take' : 'tool'}">
      {#if sheet === 'take'}
        <TakePanel theme={editor.theme} {site} />
      {:else if sheet}
        <ToolPanel tool={sheet} {editor} onfields={() => (screen = 'settings')} />
      {/if}
    </Sheet>
  {/if}
</div>
