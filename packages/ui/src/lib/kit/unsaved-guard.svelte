<script lang="ts">
  /**
   * `<UnsavedGuard when={dirty} />`: keeps a person from losing edits. While `when` is true a navigation inside the
   * app is held and asked about ("Discard unsaved changes?"), and closing or reloading the tab gets the browser's own
   * prompt. Put it anywhere on the page with the form; there is nothing else to wire.
   *
   * `bind:guard` hands out its `DirtyGuard`, so an exit that is no navigation (closing a drawer, switching a tab) asks
   * with the same dialog: `guard.leave(close)`.
   */
  import { beforeNavigate, goto } from '$app/navigation';
  import DirtyGuardDialog from '../components/EditableSection/DirtyGuardDialog.svelte';
  import { createDirtyGuard, type DirtyGuard } from '../components/EditableSection/dirty-guard.svelte.js';

  interface Props {
    /** There are unsaved edits. */
    when: boolean;
    /** A pathname whose own navigations pass: tabs and filters in the query of the page being edited. */
    stayOnPath?: string;
    /** The guard behind the component, for exits inside the page. Bindable, read-only. */
    guard?: DirtyGuard;
  }

  let { when, stayOnPath, guard = $bindable() }: Props = $props();

  const own = createDirtyGuard(() => when);
  guard = own;
  /** The navigation being replayed after "Discard" passes. */
  let passing = false;

  beforeNavigate((navigation) => {
    if (passing || !when || (stayOnPath !== undefined && navigation.to?.url.pathname === stayOnPath)) return;
    // Leaving the document: only the browser may ask. On `leave` (close, reload) `cancel` makes it; on a link to another
    // site `cancel` would only drop the click, and the guard's own `beforeunload` asks.
    if (navigation.willUnload || !navigation.to) {
      if (navigation.type === 'leave') navigation.cancel();
      return;
    }
    navigation.cancel();
    const { url } = navigation.to;
    const delta = navigation.type === 'popstate' ? navigation.delta : undefined;
    own.leave(() => {
      passing = true;
      if (delta) {
        // Back or Forward: the same step through history, not a new entry. Kit settles it on popstate.
        addEventListener('popstate', () => setTimeout(() => (passing = false)), { once: true });
        history.go(delta);
      } else void goto(url).finally(() => (passing = false));
    });
  });
</script>

<!-- No history entry of its own: Discard replays a step through history, and would land on it. -->
<DirtyGuardDialog guard={own} history={false} />
