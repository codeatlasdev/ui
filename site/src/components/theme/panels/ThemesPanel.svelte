<script lang="ts">
  // Whole themes: the looks, one from words or an image, one from a link, or back to the start.
  import { Accordion, AccordionItem, announce, Button, TextField, toast } from '@codeatlasdev/ui';
  import { RotateCcw } from '@lucide/svelte';
  import type { Editor } from '../studio-editor.svelte';
  import { themeMood, themeName } from '../studio-name';
  import { decodeState, type StudioState } from '../studio-state';
  import GeneratePanel from './GeneratePanel.svelte';
  import LooksPanel from './LooksPanel.svelte';
  import { extractCode } from './output-model';

  let { editor }: { editor: Editor } = $props();

  let pasted = $state('');
  let error = $state<string | undefined>(undefined);
  function load() {
    const code = extractCode(pasted);
    const next = code ? decodeState(code) : null;
    if (!next) return (error = 'Not a Theme Studio code');
    error = undefined;
    pasted = '';
    editor.replace(next);
    announce('Theme loaded into the editor', 'polite');
  }

  const mood = $derived(themeMood(editor.theme));

  // A theme made from words comes whole; a colour from an image lands on the current one.
  function apply(next: Partial<StudioState>, label: string) {
    editor.replace((next.colors ? next : { ...editor.theme, ...next }) as StudioState);
    toast.success(label, 2200);
  }
</script>

<div class="ts-stack">
  {#if mood}<p class="ts-mood">{themeName(editor.theme)}: {mood}</p>{/if}
  <LooksPanel theme={editor.theme} onpick={editor.replace} />
  <Accordion type="single">
    <AccordionItem value="make" title="Make one from words or a logo">
      <GeneratePanel theme={editor.theme} onapply={apply} />
    </AccordionItem>
    <AccordionItem value="open" title="Open a shared theme">
      <div class="ts-stack">
        <TextField
          label="Link or code"
          placeholder="Paste a link or v1.…"
          bind:value={pasted}
          {error}
          oninput={() => (error = undefined)}
          autocomplete="off"
        />
        <div><Button variant="outlined" onclick={load}>Load</Button></div>
      </div>
    </AccordionItem>
  </Accordion>
  <div>
    <Button variant="ghost" tone="neutral" onclick={editor.reset}>
      {#snippet leading()}<RotateCcw size={16} />{/snippet}
      Back to the starting theme
    </Button>
  </div>
</div>

<style>
  .ts-mood { margin: 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
</style>
