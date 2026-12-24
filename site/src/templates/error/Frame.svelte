<script lang="ts">
  // What every Halyard state page keeps when the rest is gone: who you are talking to, and one way out.
  import { Button } from '@codeatlasdev/ui';
  import type { Snippet } from 'svelte';
  import Mark from './Mark.svelte';

  let { children }: { children: Snippet } = $props();
</script>

<div class="halyard">
  <header>
    <a href="/templates/"><Mark />Halyard</a>
    <Button variant="ghost" href="mailto:support@halyard.example">Contact support</Button>
  </header>
  <main id="main" tabindex="-1">{@render children()}</main>
</div>

<style>
  .halyard { display: flex; flex-direction: column; min-height: var(--ca-vh); }
  header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ca-space-2); padding: calc(var(--ca-space-3) + var(--ca-safe-top)) var(--ca-space-5) var(--ca-space-3); }
  header a { display: inline-flex; align-items: center; gap: var(--ca-space-2); min-height: var(--ca-touch-target); font-family: var(--ca-font-display); font-size: var(--ca-font-size-h4); font-weight: var(--ca-font-weight-heading); color: var(--ca-text-primary); text-decoration: none; }
  main { display: flex; flex: 1; flex-direction: column; justify-content: center; align-items: center; padding: var(--ca-space-6) var(--ca-space-5) calc(var(--ca-space-12) + var(--ca-safe-bottom)); }
</style>
