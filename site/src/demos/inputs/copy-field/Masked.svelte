<script lang="ts">
  import { CopyField } from '@codeatlasdev/ui';
</script>

<div class="frame">
  <CopyField
    label="API key"
    value="acme_demo_A1b2C3d4E5F6g7H8i9J0k1L2m3N4o5P6"
    mask
    copyLabel="Copy key"
    description="Treat it like a password."
  />
</div>

<style>
  .frame { --frame-max-width: 28rem; max-width: var(--frame-max-width); }
</style>
