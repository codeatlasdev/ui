<script lang="ts">
  import { ResizableHandle, ResizablePanel, ResizablePanels } from '@codeatlasdev/ui';
</script>

<div class="frame">
  <ResizablePanels label="Mail" persist="ca-demo-mail-layout">
    <ResizablePanel id="folders" defaultSize={28} minSize={20}>
      <ul class="pane">
        <li><strong>Inbox 3</strong></li>
        <li>Sent</li>
        <li>Drafts</li>
        <li>Archive</li>
      </ul>
    </ResizablePanel>
    <ResizableHandle label="Resize folders" />
    <ResizablePanel id="main" defaultSize={72}>
      <ResizablePanels direction="vertical" label="Message list and reader">
        <ResizablePanel id="list" defaultSize={45} minSize={20}>
          <ul class="pane">
            <li><strong>Maria Souza</strong> Invoice attached</li>
            <li><strong>João Lima</strong> Friday works for us</li>
            <li><strong>Ana Costa</strong> New delivery address</li>
          </ul>
        </ResizablePanel>
        <ResizableHandle label="Resize message list" />
        <ResizablePanel id="reader" defaultSize={55} minSize={20}>
          <p class="pane">Hi, the invoice for March is attached. Could you confirm the total before Friday?</p>
        </ResizablePanel>
      </ResizablePanels>
    </ResizablePanel>
  </ResizablePanels>
</div>

<style>
  .frame { width: 100%; height: 18rem; max-width: 36rem; background: var(--ca-surface-raised); box-shadow: var(--ca-shadow-sm); border-radius: var(--ca-radius-md); overflow: hidden; }
  .pane { display: grid; align-content: start; gap: var(--ca-space-2); margin: 0; padding: var(--ca-space-3); list-style: none; font-size: var(--ca-font-size-body2); }
</style>
