<script lang="ts">
  import { X } from '@lucide/svelte';
  import type { NavModule } from './AppShell/types.js';
  import AlertDialog from './AlertDialog/AlertDialog.svelte';
  import BottomNavMoreDialog from './AppShell/BottomNavMoreDialog.svelte';
  import RailMore from './AppShell/RailMore.svelte';
  import TopNav from './AppShell/TopNav.svelte';
  import CommandPalette from './CommandPalette/CommandPalette.svelte';
  import Dialog from './Dialog/Dialog.svelte';
  import DocsSearch from './Docs/DocsSearch.svelte';
  import Drawer from './Drawer/Drawer.svelte';
  import FloatingWindow from './FloatingWindow/FloatingWindow.svelte';
  import Lightbox from './Lightbox/Lightbox.svelte';
  import MasterDetail from './MasterDetail/MasterDetail.svelte';
  import MobilePane from './MobilePane/MobilePane.svelte';
  import FloatingLayer from './Popover/FloatingLayer.svelte';
  import Sheet from './Sheet/Sheet.svelte';
  import Toaster from './Toast/Toaster.svelte';
  import RequiredUpdate from '../offline/RequiredUpdate.svelte';
  import PrintViewer from '../print/PrintViewer.svelte';
  import StoryViewer from '../social/StoryViewer.svelte';

  /** One layer of the library, open, by the file that renders its root. */
  let { which }: { which: string } = $props();
  const noop = () => {};
  const item = (label: string): NavModule => ({ id: label, label, icon: X, basePath: `/${label}`, items: [{ id: label, label, icon: X, path: `/${label}` }] });
  // The second is only in the "More" menu of the top bar and does not fit the rail: both draw their menu.
  const modules: NavModule[] = [item('one'), { ...item('two'), moreOnly: true }];
  let dock = $state<HTMLElement>();
  let anchor = $state<HTMLElement>();
</script>

{#snippet text()}Text{/snippet}
<button bind:this={anchor}>Anchor</button>
<ul bind:this={dock}><li></li><li></li></ul>

{#if which === 'components/AlertDialog/AlertDialog.svelte'}
  <AlertDialog open title="T" onconfirm={noop} />
{:else if which === 'components/AppShell/BottomNavMoreDialog.svelte'}
  <BottomNavMoreDialog rest={[]} restIdx={[]} hrefOf={() => undefined} name={() => ''} current={0} body={text} onpick={noop} onclose={noop} />
{:else if which === 'components/AppShell/RailMore.svelte'}
  <RailMore id="m" {modules} {dock} {anchor} activeIndex={0} labels={false} onSelect={noop} />
{:else if which === 'components/AppShell/TopNav.svelte'}
  <TopNav {modules} pathname="/one" onNavigate={noop} />
{:else if which === 'components/CommandPalette/CommandPalette.svelte'}
  <CommandPalette open modules={[]} onNavigate={noop} />
{:else if which === 'components/Dialog/Dialog.svelte'}
  <Dialog open title="T">Text</Dialog>
{:else if which === 'components/Docs/DocsSearch.svelte'}
  <DocsSearch open index={[]} onselect={noop} />
{:else if which === 'components/Drawer/Drawer.svelte'}
  <Drawer open title="T">Text</Drawer>
{:else if which === 'components/FloatingWindow/FloatingWindow.svelte'}
  <FloatingWindow title="T">Text</FloatingWindow>
{:else if which === 'components/Lightbox/Lightbox.svelte'}
  <Lightbox open src="a.png" alt="A" />
{:else if which === 'components/MasterDetail/MasterDetail.svelte'}
  <MasterDetail selected="a" master={text} detail={text} />
{:else if which === 'components/MobilePane/MobilePane.svelte'}
  <MobilePane open title="T">Text</MobilePane>
{:else if which === 'components/Popover/FloatingLayer.svelte'}
  <!-- Popover, Tooltip, HoverCard, menus, Select, Combobox and the pickers all draw this root. -->
  <FloatingLayer open {anchor}>Text</FloatingLayer>
{:else if which === 'components/Sheet/Sheet.svelte'}
  <Sheet open title="T">Text</Sheet>
{:else if which === 'components/Toast/Toaster.svelte'}
  <Toaster />
{:else if which === 'offline/RequiredUpdate.svelte'}
  <RequiredUpdate onreload={noop} />
{:else if which === 'print/PrintViewer.svelte'}
  <PrintViewer open title="T" document={text} />
{:else if which === 'social/StoryViewer.svelte'}
  <StoryViewer open items={[{ src: 'a.png', alt: 'A' }]} />
{/if}
