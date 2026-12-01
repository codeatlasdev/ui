<script lang="ts">
  import { onMount } from 'svelte';
  import SceneHost from '../../../src/lib/scene/SceneHost.svelte';

  // `?mode=` picks the arm: none (no scene), held (SceneHost with hold until the data answered), eager (no hold).
  const mode = new URLSearchParams(location.search).get('mode') ?? 'none';
  let rows = $state<string[]>([]);
  let loaded = $state(false);

  onMount(async () => {
    const res = await fetch('/data');
    rows = await res.json();
    loaded = true;
  });
</script>

<main>
  <div class="card">
    {#if mode !== 'none'}
      <SceneHost scene={() => import('./Scene.svelte')} allow={true} hold={mode === 'held' ? !loaded : undefined}>
        {#snippet fallback()}<div class="sphere"></div>{/snippet}
      </SceneHost>
    {:else}
      <div class="sphere"></div>
    {/if}
  </div>
  <!-- The only text of the page arrives with the data: its paint is the first contentful paint. -->
  <ul>{#each rows as row (row)}<li>{row}</li>{/each}</ul>
</main>

<style>
  main { font: 16px sans-serif; padding: 16px; display: grid; gap: 16px; }
  .card { width: 255px; height: 255px; }
  .sphere { width: 100%; height: 100%; border-radius: 50%; background: radial-gradient(circle at 30% 30%, #9cf, #136); }
</style>
