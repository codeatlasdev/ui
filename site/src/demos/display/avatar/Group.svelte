<script lang="ts">
  import { AvatarGroup } from '@codeatlasdev/ui';

  const reviewers = [
    { name: 'Alice Moreira', src: '/demo/people/alice.svg' },
    { name: 'Bob Tavares', src: '/demo/people/bob.svg' },
    { name: 'Clara Nunes', src: '/demo/people/clara.svg' },
    { name: 'Davi Prado' },
    { name: 'Eva Ramos' },
    { name: 'Fabio Lins' },
  ];
</script>

<AvatarGroup items={reviewers} max={4} label="Reviewers" />
