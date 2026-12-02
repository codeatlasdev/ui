<script lang="ts">
	import MediaGrid, { type MediaGridItem } from "./MediaGrid.svelte";

	// Inline SVG stills keep the baseline offline and deterministic.
	const still = (fill: string) =>
		`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="${fill}"/></svg>`)}`;

	const items: MediaGridItem[] = [
		{ src: still("#7aa2c8"), alt: "Photo" },
		{ type: "video", src: "clip.mp4", poster: still("#c88a7a"), title: "With poster", duration: "0:42" },
		{ type: "video", src: "clip.webm", alt: "No still frame", duration: "1:05" },
		{ src: "", alt: "No source" },
	];
</script>

<div
	data-testid="matrix"
	style="display:grid;gap:16px;padding:16px;width:max-content;grid-template-columns:repeat(2,20rem)"
>
	<MediaGrid {items} />
	<MediaGrid items={[{ type: "video", src: "clip.webm", alt: "Clip" }]} />
</div>
