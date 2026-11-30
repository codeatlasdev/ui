<script lang="ts">
  /**
   * RequirePermission: renders `children` when `allowed`, `AccessDenied` otherwise (a 403, not a 404).
   * Compute `allowed` in your app (role, scope, feature flag): this only decides what to show.
   */
  import type { Snippet } from 'svelte';
  import AccessDenied from './AccessDenied.svelte';

  interface Props {
    allowed: boolean;
    children: Snippet;
    /** Replaces the default `AccessDenied`. */
    denied?: Snippet;
    /** Height of the content the denial replaces, any CSS length. */
    minHeight?: string;
  }

  let { allowed, children, denied, minHeight }: Props = $props();
</script>

{#if allowed}
  {@render children()}
{:else if denied}
  {@render denied()}
{:else}
  <AccessDenied {minHeight} inline />
{/if}
