<script lang="ts">
	import TrackPreview from "./TrackPreview.svelte";

	interface Props {
		track: MediaStreamTrack | null;
		size?: { width: number; height: number };
	}
	let { track, size }: Props = $props();
	let region = $state<{ x: number; y: number; width: number; height: number } | null>(null);
</script>

<output data-testid="region">{region ? `${region.x},${region.y},${region.width},${region.height}` : "none"}</output>
<TrackPreview {track} {size} bind:region />
