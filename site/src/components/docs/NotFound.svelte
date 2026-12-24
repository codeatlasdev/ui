<script lang="ts">
  // The 404 page: the two ways on that a lost visitor needs, search and the list of components.
  import { Button, DocsSearch, ErrorPage } from "@codeatlasdev/ui";
  import { siteHeader } from "../site/site-header";

  let open = $state(false);
</script>

<ErrorPage status={404} message="This page does not exist. Search for it, or open the list of components. Agents: read /llms.txt.">
  {#snippet actions()}
    <Button variant="outlined" tone="neutral" onclick={() => (open = true)}>Search</Button>
    <Button variant="outlined" tone="neutral" href="/gallery/">Components</Button>
  {/snippet}
</ErrorPage>
<DocsSearch bind:open index={siteHeader.searchIndex} {...siteHeader.searchText} onselect={(href) => location.assign(href)} />
