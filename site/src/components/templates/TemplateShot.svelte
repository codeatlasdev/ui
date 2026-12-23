<script lang="ts">
	// A template as it looks now: the real page, drawn small in the reader's scheme. The link around it opens the page.
	import { colorScheme } from "@codeatlasdev/ui";
	import PageThumb from "~/components/gallery/PageThumb.svelte";

	let { route, title }: { route: string; title: string } = $props();
</script>

<PageThumb {route} {title} scheme={colorScheme.isDark ? "dark" : "light"} />
