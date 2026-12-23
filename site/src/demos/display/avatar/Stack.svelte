<script lang="ts">
  import { Avatar } from '@codeatlasdev/ui';

  const people = [
    { src: '/demo/people/alice.svg', alt: 'Alice' },
    { src: '/demo/people/bob.svg', alt: 'Bob' },
    { src: '/demo/people/clara.svg', alt: 'Clara' },
    { alt: '+4' },
  ];
</script>

<div class="stack">
  {#each people as p, i}
    <div class="item" style="--z:{people.length - i}">
      <Avatar src={p.src} alt={p.alt} size="md" />
    </div>
  {/each}
</div>

<style>
  .stack { display: flex; align-items: center; }
  .item { margin-left: calc(var(--ca-space-2-5) * -1); position: relative; z-index: var(--z, 0); }
  .item:first-child { margin-left: 0; }
</style>
