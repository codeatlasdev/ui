<script lang="ts">
  /** Harness: a `Screen` (or a `PageShell` with both sets of actions) as the page of an `AppShellLayout`, or alone. */
  import { Download, House } from '@lucide/svelte';
  import AppShellLayout from '../AppShell/AppShellLayout.svelte';
  import type { NavModule } from '../AppShell/types.js';
  import PageShell from '../PageShell/PageShell.svelte';
  import Screen, { type ScreenAction, type ScreenDecision } from './Screen.svelte';

  type Act = Pick<ScreenAction, 'id' | 'label' | 'disabled' | 'disabledReason'> & { icon?: boolean };
  let { shell = true, page = 'screen', kind = 'list', secondary = [], destructive = [], onrun, ondecisions, fullscreen = false }: {
    shell?: boolean;
    /** `none`: the shell stays, the page leaves (a route change). */
    page?: 'screen' | 'page-shell' | 'none';
    kind?: 'list' | 'form';
    secondary?: Act[];
    destructive?: Act[];
    onrun?: (id: string) => void;
    ondecisions?: (d: ScreenDecision[]) => void;
    fullscreen?: boolean;
  } = $props();

  const act = ({ icon, ...a }: Act): ScreenAction => ({ ...a, icon: icon ? Download : undefined, run: () => onrun?.(a.id) });
  const modules: NavModule[] = [{ id: 'deals', label: 'Deals', icon: House, basePath: '/deals', items: [] }];
</script>

{#snippet body()}
  {#if page === 'screen'}
    <Screen {kind} entity={{ title: 'Deals' }} primary={act({ id: 'new', label: 'New deal' })} secondary={secondary.map(act)} destructive={destructive.map(act)} {ondecisions}><p>Rows</p></Screen>
  {:else if page === 'page-shell'}
    <PageShell title="Deals">
      {#snippet actions()}<button type="button">Export deals</button>{/snippet}
      {#snippet barActions()}<button type="button" aria-label="Export"></button>{/snippet}
      <p>Rows</p>
    </PageShell>
  {/if}
{/snippet}

{#if shell}
  <AppShellLayout {modules} pathname="/deals" persistPanel={false} {fullscreen}>{@render body()}</AppShellLayout>
{:else}
  <main>{@render body()}</main>
{/if}
