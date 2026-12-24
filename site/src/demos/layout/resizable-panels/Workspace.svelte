<script lang="ts">
  import { ResizableHandle, ResizablePanel, ResizablePanels } from '@codeatlasdev/ui';

  let sizes = $state<number[]>([30, 70]);
  const files = ['prices.md', 'hours.md', 'returns.md'];
</script>

<div class="frame">
  <ResizablePanels label="Workspace" onlayout={(s) => (sizes = s)}>
    <ResizablePanel id="files" defaultSize={30} minSize={15} maxSize={50}>
      <ul class="pane">{#each files as file (file)}<li>{file}</li>{/each}</ul>
    </ResizablePanel>
    <ResizableHandle label="Resize files" />
    <ResizablePanel id="editor" defaultSize={70}>
      <div class="pane">
        <strong>prices.md</strong>
        <p>Full service, $145. Parts are billed on top.</p>
        <p>Flat tyre, $18, while you wait.</p>
      </div>
    </ResizablePanel>
  </ResizablePanels>
</div>
<p class="note">Files {Math.round(sizes[0])}% · Editor {Math.round(sizes[1])}%. Focus the handle and use the arrow keys.</p>

<style>
  .frame { height: 12rem; max-width: 36rem; border: var(--ca-border-width) solid var(--ca-outline-default); border-radius: var(--ca-radius-md); overflow: hidden; }
  .pane { margin: 0; padding: var(--ca-space-3); color: var(--ca-text-primary); font-size: var(--ca-font-size-body2); list-style: none; }
  .pane li { padding-block: var(--ca-space-1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .note { margin: var(--ca-space-2) 0 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
</style>
