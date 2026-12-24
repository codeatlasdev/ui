<script lang="ts">
  import { Lightbox } from '@codeatlasdev/ui';

  const photo =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#f6c99f"/><circle cx="450" cy="140" r="56" fill="#fff3d6"/><path d="M0 270Q160 150 330 270T640 250V400H0Z" fill="#7a9e86"/><path d="M0 340Q210 250 420 335T640 325V400H0Z" fill="#3f6355"/></svg>'
    );
  let open = $state(false);
</script>

<button type="button" class="thumb" onclick={() => (open = true)}>
  <img src={photo} alt="Hills at sunset" width="320" height="200" />
  <span>View photo</span>
</button>
<Lightbox bind:open src={photo} alt="Hills at sunset" />

<style>
  .thumb { display: grid; gap: var(--ca-space-2); margin-inline: auto; padding: 0; border: 0; background: none; color: var(--ca-text-secondary); font: inherit; cursor: pointer; }
  .thumb img { display: block; inline-size: 100%; max-inline-size: 20rem; block-size: auto; border-radius: var(--ca-radius-lg); }
</style>
