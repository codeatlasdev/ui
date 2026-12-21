<script lang="ts">
  // `RouteProgress` driven by SvelteKit's `navigating` (`$app/state`), so it lives in `/kit`. Another router
  // mounts `RouteProgress` from the main entry and passes `pending` itself (#1885).
  import { navigating } from '$app/state';
  import RouteProgress from '../components/RouteProgress/RouteProgress.svelte';
  import type { RouteProgressOptions } from '../components/RouteProgress/route-progress.js';

  /** Every prop of `RouteProgress` (defaults included) but `pending`, which SvelteKit's `navigating` sets. */
  // oxlint-disable-next-line typescript/no-empty-interface -- the manifest lists an interface's members, not an alias's
  interface Props extends RouteProgressOptions {}

  let props: Props = $props();
</script>

<RouteProgress {...props} pending={navigating.to !== null} />
