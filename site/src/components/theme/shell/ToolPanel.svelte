<script lang="ts">
  import ColourPanel from '../panels/ColourPanel.svelte';
  import MotionPanel from '../panels/MotionPanel.svelte';
  import ShapePanel from '../panels/ShapePanel.svelte';
  import StylePanel from '../panels/StylePanel.svelte';
  import ThemesPanel from '../panels/ThemesPanel.svelte';
  import TypePanel from '../panels/TypePanel.svelte';
  import type { Editor } from '../studio-editor.svelte';
  import type { ToolId } from './tools';

  interface Props {
    tool: ToolId;
    editor: Editor;
    onfields: () => void;
  }
  let { tool, editor, onfields }: Props = $props();

  const PANELS = { colour: ColourPanel, type: TypePanel, surface: StylePanel, motion: MotionPanel };
</script>

{#if tool === 'themes'}
  <ThemesPanel {editor} />
{:else if tool === 'shape'}
  <ShapePanel theme={editor.theme} patch={editor.patch} {onfields} />
{:else}
  {@const Panel = PANELS[tool]}
  <Panel theme={editor.theme} patch={editor.patch} />
{/if}
