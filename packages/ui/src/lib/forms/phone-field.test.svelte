<script lang="ts">
  import PhoneField from './PhoneField.svelte';

  let value = $state('');
</script>

<PhoneField label="Phone" bind:value />
<output>{value}</output>
