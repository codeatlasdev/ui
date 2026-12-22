<script lang="ts">
  import { AsideSplit, Badge, Card, FormSection, PropertyList, PropertyRow, TextField } from '@codeatlasdev/ui';

  let company = $state('Padaria Aurora');
  let contact = $state('Marina Duarte');
</script>

<AsideSplit asideKind="properties" asideLabel="Deal summary">
  <Card>
    <FormSection title="Company">
      <TextField label="Name" bind:value={company} />
      <TextField label="Contact" bind:value={contact} />
    </FormSection>
  </Card>
  {#snippet aside()}
    <Card title={company}>
      {#snippet headerActions()}<Badge tone="success" subtle dot>Negotiation</Badge>{/snippet}
      <PropertyList label="Deal">
        <PropertyRow label="Value">$12,400</PropertyRow>
        <PropertyRow label="Contact">{contact}</PropertyRow>
        <PropertyRow label="Closes">Jan 30</PropertyRow>
      </PropertyList>
    </Card>
  {/snippet}
</AsideSplit>
