<script lang="ts">
  import { Card, DropdownMenuItem, Menubar, MenubarMenu } from '@codeatlasdev/ui';

  let open = $state(false);
</script>

<Card title="Spring launch plan" headingLevel={3} full>
  <Menubar aria-label="Document" onOpenChange={(o) => (open = o)}>
    <MenubarMenu label="Share">
      <DropdownMenuItem>Copy link</DropdownMenuItem>
      <DropdownMenuItem>Invite people</DropdownMenuItem>
    </MenubarMenu>
    <MenubarMenu label="Insert">
      <DropdownMenuItem>Table</DropdownMenuItem>
      <DropdownMenuItem>Image</DropdownMenuItem>
    </MenubarMenu>
  </Menubar>
  <p>Week one: email the 214 customers who bought a tune-up last spring. Week two: open Saturday mornings.</p>
  <p class="note">A menu is {open ? 'open' : 'closed'}.</p>
</Card>

<style>
  p { margin: var(--ca-space-4) 0 0; }
  .note { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
