<script lang="ts">
  import MenuHost from './MenuHost.svelte';
  import { createMenu } from './menu.svelte.js';
  const menu = createMenu();
  const items = [{ label: 'Rename' }];
</script>

<div data-testid="list"><button onclick={(e) => menu.open(e, items)}>More</button></div>
<div data-testid="log">line</div>
<MenuHost {menu} />
