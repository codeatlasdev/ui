<script lang="ts">
	// The picture behind a product. It says nothing the text does not, so it has no alternative text.
	import { SKIES, type WorldId, WORLDS } from "./worlds";

	interface Props {
		id: WorldId;
		/** How wide it is drawn, for the browser to pick the file. */
		sizes: string;
		/** The first screen: loaded at once. */
		first?: boolean;
		onload?: () => void;
	}
	let { id, sizes, first = false, onload }: Props = $props();
	const [small, large] = $derived(WORLDS[id]);
</script>

<img
	src={small.src}
	srcset="{small.src} {small.width}w, {large.src} {large.width}w"
	{sizes}
	width={large.width}
	height={large.height}
	alt=""
	loading={first ? "eager" : "lazy"}
	fetchpriority={first ? "high" : undefined}
	decoding="async"
	style="--sky:linear-gradient({SKIES[id]})"
	{onload}
/>

<style>
	img {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
		background: var(--sky);
		/* `--world-at`: the part of the picture that stays in a narrow box. */
		object-position: var(--world-at, 50%) 50%;
	}
</style>
