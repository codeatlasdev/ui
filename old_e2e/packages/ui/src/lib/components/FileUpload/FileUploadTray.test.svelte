<script lang="ts">
  import FileUpload, { type FileStatus } from './FileUpload.svelte';
  import Button from '../Button/Button.svelte';

  let { statuses = {}, ...rest }: { statuses?: Record<string, FileStatus>; [key: string]: unknown } = $props();
  let files = $state<File[]>([]);
  let ready = $state(true);
</script>

<FileUpload bind:files bind:ready multiple tray status={(f) => statuses[f.name] ?? {}} {...rest} />
<Button disabled={!ready} disabledReason={ready ? undefined : 'Describe every image'}>Send</Button>
<output data-testid="count">{files.length}</output>
