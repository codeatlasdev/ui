<script lang="ts">
	import Sheet from "../components/Sheet/Sheet.svelte";
	import ImageCrop from "./ImageCrop.svelte";

	interface Props {
		src: string;
		mime?: "image/jpeg" | "image/png";
		aspect?: { w: number; h: number };
		inSheet?: boolean;
		onconfirm?: (blob: Blob) => void;
		onkeepfocal?: (focal: { x: number; y: number }) => void;
		onerror?: (error: Error) => void;
	}
	let { src, mime, aspect = { w: 16, h: 9 }, inSheet = false, onconfirm, onkeepfocal, onerror }: Props = $props();
	let focal = $state({ x: 0.5, y: 0.5 });
	let open = $state(true);
</script>

<output data-testid="focal">{focal.x.toFixed(2)},{focal.y.toFixed(2)}</output>
{#if inSheet}
	<Sheet bind:open title="Crop image">
		<ImageCrop bind:focal {src} {mime} {aspect} {onconfirm} {onkeepfocal} {onerror} />
	</Sheet>
{:else}
	<ImageCrop bind:focal {src} {mime} {aspect} {onconfirm} {onkeepfocal} {onerror} />
{/if}
