<script lang="ts">
  import { InstallGuide } from '@codeatlasdev/ui';

  const targets = [
    { id: 'iphone', label: 'Safari on iPhone', env: { platform: 'ios', browser: 'safari' } },
    { id: 'android', label: 'Chrome on Android', env: { platform: 'android', browser: 'chrome' } },
    { id: 'windows', label: 'Edge on Windows', env: { platform: 'windows', browser: 'edge' } },
    { id: 'mac', label: 'Safari on macOS', env: { platform: 'macos', browser: 'safari' } },
  ] as const;
  let picked = $state<(typeof targets)[number]['id']>('iphone');
  const target = $derived(targets.find((t) => t.id === picked) ?? targets[0]);
</script>

<div class="stage">
  <label>
    Browser and system
    <select bind:value={picked}>
      {#each targets as t (t.id)}<option value={t.id}>{t.label}</option>{/each}
    </select>
  </label>
  {#key picked}<InstallGuide env={target.env} />{/key}
</div>

<style>
  .stage { display: grid; gap: var(--ca-space-3); max-inline-size: calc(var(--ca-space-unit) * 100); }
  label { display: grid; gap: var(--ca-space-1); font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  select { font: inherit; padding: var(--ca-space-1) var(--ca-space-2); border-radius: var(--ca-radius-sm); border: var(--ca-border-width) solid var(--ca-outline-control); background: var(--ca-surface-raised); color: var(--ca-text-primary); }
</style>
