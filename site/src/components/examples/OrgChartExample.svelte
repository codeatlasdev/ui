<script lang="ts">
  import { OrgChart, UserCell } from '@codeatlasdev/ui';

  const team = [
    { id: '1', name: 'Marina Costa', role: 'Chief executive' },
    { id: '2', boss: '1', name: 'Rafael Lima', role: 'Head of product' },
    { id: '3', boss: '1', name: 'Priya Nair', role: 'Head of engineering' },
    { id: '4', boss: '1', name: 'Tomás Alves', role: 'Head of sales' },
    { id: '5', boss: '2', name: 'Julia Rocha', role: 'Product designer' },
    { id: '6', boss: '3', name: 'Daniel Okafor', role: 'Tech lead' },
    { id: '7', boss: '3', name: 'Lea Martins', role: 'Engineer' },
    { id: '8', boss: '6', name: 'Bruno Souza', role: 'Engineer' },
    { id: '9', boss: '4', name: 'Sofia Mendes', role: 'Account executive' },
  ];
</script>

<OrgChart nodes={team} getId={(p) => p.id} parentId={(p) => p.boss} label="Company">
  {#snippet node(person)}<UserCell name={person.name} note={person.role} />{/snippet}
</OrgChart>
