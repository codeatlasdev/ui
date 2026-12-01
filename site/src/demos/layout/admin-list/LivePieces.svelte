<script lang="ts">
  import { AvailabilityBar, Card, Flex, PulseDot, Stack, formatTimeInZone } from '@codeatlasdev/ui';
  import { Sparkline } from '@codeatlasdev/ui/charts';

  const hour = (h: number) => Date.UTC(2026, 10, 30, h);
  const from = hour(0);
  const to = hour(24);
  const intervals = [
    { from: hour(0), to: hour(14), status: 'up' as const },
    { from: hour(14), to: hour(15), status: 'down' as const },
    { from: hour(15), to: hour(19), status: 'degraded' as const },
    { from: hour(21), to: hour(24), status: 'up' as const },
  ];
  // Requests per hour; null is an hour nobody measured, drawn as a break, never as zero.
  const requests = [12, 15, 14, 18, null, null, 22, 30, 28, null, 35, 33, 31, 29];
</script>

<Card>
  <Stack gap="4">
    <Flex align="center" gap="2">
      <PulseDot status="success" label="Live" />
      <span class="title">API</span>
      <span class="when">Last check {formatTimeInZone(hour(21) + 10 * 60_000, { locale: 'en-US', timeZone: 'America/Sao_Paulo' })} (São Paulo)</span>
    </Flex>
    <Stack gap="1.5">
      <span class="label">Availability, last 24 hours</span>
      <AvailabilityBar label="API availability, last 24 hours" {intervals} {from} {to} />
    </Stack>
    <Stack gap="1.5">
      <span class="label">Requests per hour</span>
      <Sparkline data={requests} trend="up" height="48px" />
    </Stack>
  </Stack>
</Card>

<style>
  .title { font-weight: var(--ca-font-weight-semibold); }
  .when { margin-inline-start: auto; font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .label { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
</style>
