<script lang="ts">
  import { Card, Button, Section, Text } from '@codeatlasdev/ui';
</script>

<div class="titled">
  <Card title="Team members" description="Who has access">
    {#snippet headerActions()}<Button size="sm" variant="outlined">Invite</Button>{/snippet}
    <Text role="caption" tone="muted">The card header: title, description and actions.</Text>
  </Card>

  <Section title="Pending invites" count={2} py="0">
    {#snippet actions()}<Button size="sm" variant="ghost">Resend</Button>{/snippet}
    <Text role="caption" tone="muted">The same header without a card.</Text>
  </Section>
</div>

<style>
  .titled { --demo-max-width: 420px; max-width: var(--demo-max-width); width: 100%; display: grid; gap: var(--ca-space-4); }
</style>
