<script lang="ts">
  import { Button, ConsentBanner } from '@codeatlasdev/ui';
  import { createAnalytics, createConsent } from '@codeatlasdev/ui/analytics';

  const consent = createConsent({ storageKey: 'demo-consent' });
  let log = $state<string[]>([]);
  const note = (line: string) => (log = [line, ...log].slice(0, 4));

  // The transport is a stand-in: a real site forwards to Tag Manager with `dataLayerTransport()`.
  const analytics = createAnalytics({
    consent,
    events: { signup: ['method'] },
    transport: { event: (name) => note(`sent: ${name}`), consent: (s) => note(`analytics_storage: ${s.analytics_storage}`) },
    ondrop: (d) => note(`blocked: ${d.reason}`),
  });

  function track(method: string) {
    analytics.track('signup', { method });
  }
</script>

<div class="stage">
  <ConsentBanner {consent} class="demo-consent" />
  <div class="row">
    <Button size="sm" variant="outlined" onclick={() => track('email')}>Track signup</Button>
    <Button size="sm" variant="outlined" onclick={() => track('ana@acme.com')}>Track with an email</Button>
    <Button size="sm" variant="ghost" onclick={() => consent.reset()}>Reset choice</Button>
  </div>
  <ul class="log" aria-live="polite">
    {#each log as line}<li>{line}</li>{/each}
  </ul>
</div>

<style>
  .stage { position: relative; min-height: calc(var(--ca-space-8) * 6); display: flex; flex-direction: column; gap: var(--ca-space-3); }
  .row { display: flex; flex-wrap: wrap; gap: var(--ca-space-2); }
  .log { margin: 0; padding-inline-start: var(--ca-space-5); font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  /* The banner is fixed to the viewport on a real page; inside the demo it sits in the stage. */
  .stage :global(.demo-consent) { position: static; inset: auto; margin: 0; }
</style>
