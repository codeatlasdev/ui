<script lang="ts">
  /**
   * ErrorActions: one place for the extra action of every error screen ("Report problem"). Put it in the root layout;
   * `ErrorPage`, `QueryError`, `RouteError` and a failed `Boundary` or `CrashBoundary` under it show the snippet in
   * their row of buttons, also where retry is hidden. A screen's own `actions` wins. It renders no element.
   */
  import type { Snippet } from 'svelte';
  import { type ErrorActionsContext, setErrorActions } from './error-actions.js';

  interface Props {
    /** The extra action, given the `error` and the `message` the screen shows. */
    actions: Snippet<[ErrorActionsContext]>;
    children?: Snippet;
  }

  let { actions, children }: Props = $props();

  setErrorActions(() => actions);
</script>

{@render children?.()}
