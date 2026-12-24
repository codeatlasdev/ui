<script lang="ts">
  import { Badge, CopyText, SimpleTable, formatNumber } from "@codeatlasdev/ui";

  const links = [
    { url: "https://atla.bio/promo", visits: 1284, live: true },
    { url: "https://atla.bio/catalogo-de-inverno-2026", visits: 96, live: true },
    { url: "https://atla.bio/lista-de-espera", visits: 0, live: false },
  ];
</script>

<SimpleTable>
  <caption class="ca-sr-only">Short links</caption>
  <thead>
    <tr><th>Link</th><th>Status</th><th class="num">Visits</th></tr>
  </thead>
  <tbody>
    {#each links as link (link.url)}
      <tr>
        <td class="primary"><CopyText value={link.url} display={link.url.replace("https://", "")} /></td>
        <td><Badge tone={link.live ? "success" : "neutral"} subtle dot>{link.live ? "Live" : "Paused"}</Badge></td>
        <td class="num">{formatNumber(link.visits)}</td>
      </tr>
    {/each}
  </tbody>
</SimpleTable>
