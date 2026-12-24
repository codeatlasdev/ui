<script lang="ts">
  // A planned window: what is down, what keeps working and when it ends, on the reader's own clock.
  import { Card, CountdownRing, StatusChip, formatDate } from '@codeatlasdev/ui';
  import { onMount } from 'svelte';
  import Frame from './Frame.svelte';

  // Sample window. An app takes the end time from its deploy settings.
  const MINUTES = 42;

  const SERVICES = [
    { name: 'Published sites', note: 'Visitors see them as usual', status: 'success', label: 'Online' },
    { name: 'Forms and domains', note: 'Nothing to do on your side', status: 'success', label: 'Online' },
    { name: 'Builds and deploys', note: 'Pushes wait in line and run after', status: 'warning', label: 'Paused' },
    { name: 'Dashboard', note: 'Sign-in opens again when we finish', status: 'error', label: 'Down' },
  ] as const;

  // The clock time is only known in the browser.
  let back = $state('');
  onMount(() => {
    back = formatDate(Date.now() + MINUTES * 60_000, navigator.language, { hour: '2-digit', minute: '2-digit' });
  });
</script>

<Frame>
  <div class="window">
    <CountdownRing seconds={MINUTES * 60} max={60 * 60} size={128} label="Time until we are back" />
    <h1>We are moving the build servers</h1>
    <p>{back ? `Back by ${back}, your time.` : `Back in about ${MINUTES} minutes.`} Your published sites stay online.</p>
    <Card title="Right now" headingLevel={2}>
      <ul>
        {#each SERVICES as service (service.name)}
          <li>
            <span>{service.name}<small>{service.note}</small></span>
            <StatusChip status={service.status} label={service.label} />
          </li>
        {/each}
      </ul>
    </Card>
  </div>
</Frame>

<style>
  .window { --halyard-window: 30rem; display: flex; flex-direction: column; align-items: center; gap: var(--ca-space-4); width: 100%; max-width: var(--halyard-window); text-align: center; }
  .window > :global(:last-child) { align-self: stretch; text-align: start; }
  h1 { margin: 0; font-family: var(--ca-font-display); font-size: var(--ca-font-size-h2); font-weight: var(--ca-font-weight-heading); letter-spacing: var(--ca-heading-tracking); line-height: 1.2; color: var(--ca-text-primary); text-wrap: balance; }
  p { margin: 0; color: var(--ca-text-secondary); text-wrap: pretty; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; justify-content: space-between; gap: var(--ca-space-3); padding: var(--ca-space-3) 0; border-top: var(--ca-border-width) solid var(--ca-outline-subtle); color: var(--ca-text-primary); }
  li:first-child { border-top: none; }
  small { display: block; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
