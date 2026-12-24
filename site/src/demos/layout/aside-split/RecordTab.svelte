<script lang="ts">
  import { AsideSplit, Badge, Card, FormSection, PropertyList, PropertyRow, TextField } from '@codeatlasdev/ui';

  let company = $state('Padaria Aurora');
  let contact = $state('Marina Duarte');
</script>

<AsideSplit asideKind="properties" asideLabel="Deal summary">
  <Card flush>
    <FormSection title="Company">
      <TextField label="Name" bind:value={company} />
      <TextField label="Contact" bind:value={contact} />
    </FormSection>
  </Card>
  {#snippet aside()}
    <Card title={company}>
      {#snippet headerActions()}<Badge tone="success" subtle dot>Negotiation</Badge>{/snippet}
      <PropertyList label="Deal">
        <PropertyRow label="Value" value="$12,400" />
        <PropertyRow label="Contact" value={contact} />
        <PropertyRow label="Closes" value="Jan 30" />
      </PropertyList>
    </Card>
  {/snippet}
</AsideSplit>
