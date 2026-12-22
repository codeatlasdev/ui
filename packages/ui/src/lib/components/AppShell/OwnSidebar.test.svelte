<script lang="ts">
	import type { SidebarNavProps } from "./types.js";

	let { brand, context, top, bottom }: SidebarNavProps = $props();
</script>

<nav class="own-sidebar" aria-label="Modules">
	{@render brand?.()}{@render context?.()}{@render top?.()}{@render bottom?.()}
</nav>
