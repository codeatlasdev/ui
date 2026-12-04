<script lang="ts">
  import ConsentScreen from './ConsentScreen.svelte';
  import type { Permission } from './PermissionList.svelte';

  interface Props {
    verified?: boolean;
    status?: 'idle' | 'working' | 'success';
    onallow?: () => void;
    ondeny?: () => void;
  }
  let { verified = true, status = 'idle', onallow, ondeny }: Props = $props();
  const permissions: Permission[] = [
    { id: 'read', label: 'Ver seus projetos', description: 'Lê nomes e datas.', risk: 'low' },
    { id: 'write', label: 'Editar tarefas', risk: 'medium' },
    { id: 'delete', label: 'Apagar dados', description: 'Remove itens sem volta.', risk: 'high' },
  ];
</script>

<div class="page">
<ConsentScreen
  app={{ name: 'Claude' }}
  product={{ name: 'Wi' }}
  returnHost="claude.ai"
  publisher="anthropic.com"
  {permissions}
  {verified}
  {status}
  {onallow}
  {ondeny}
>
  {#snippet choices()}<p>Organização: Acme</p>{/snippet}
</ConsentScreen>
</div>

<style>
  .page { padding-inline: var(--ca-page-px-sm); }
</style>
