<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { qrCode } from "../i18n/groups/qrCode.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import { encodeQr, type QrEcc, type QrMatrix, qrPath } from "./encode.js";

	/**
	 * QrCode: a QR code drawn as one SVG path. It stays dark on a light tile in every theme, with its quiet zone,
	 * because scanners read dark modules on a light ground: do not recolour it. `value` unset is a placeholder
	 * while the link is made; `expired` dims the code, says so and offers `onrefresh`, so a stale pairing code
	 * is never scanned by mistake.
	 *
	 *   <QrCode value={pairingUrl} label="Scan to pair your phone" size={188} />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class"> {
		/** The text to encode (a link, a payload). Unset shows the placeholder. */
		value?: string;
		/** Error correction. Default `M`. */
		ecc?: QrEcc;
		/** Side of the tile in CSS pixels. Default 188. Or set `--ca-qr-size` yourself. */
		size?: number;
		/** Light modules around the code. Default 4, as the standard asks; use 1 on small prints. */
		margin?: number;
		/** Names the image for assistive tech. Default "QR code"; say what scanning does. */
		label?: string;
		/** The code can no longer be used: it is dimmed, "expired" is announced and the refresh button appears. */
		expired?: boolean;
		/** The refresh button was pressed. */
		onrefresh?: () => void;
		class?: string;
	}

	let { value, ecc = "M", size = 188, margin = 4, label, expired = false, onrefresh, class: className = "", ...rest }: Props = $props();
	const t = useMessages(qrCode);

	const result = $derived.by((): { matrix: QrMatrix } | { error: true } | undefined => {
		if (value === undefined || value === "") return undefined;
		try {
			return { matrix: encodeQr(value, { ecc }) };
		} catch {
			return { error: true };
		}
	});
	const matrix = $derived(result && "matrix" in result ? result.matrix : undefined);
	const side = $derived(matrix ? matrix.size + 2 * margin : 0);
</script>

<div {...rest} class="ca-qr {className}" style:--ca-qr-size={`${size}px`} data-state={expired ? "expired" : matrix ? "ready" : result ? "error" : "loading"}>
	{#if matrix}
		<svg class="ca-qr__svg" viewBox="0 0 {side} {side}" role="img" aria-label={label ?? t().qrCode.label} shape-rendering="crispEdges">
			<rect width={side} height={side} fill="#fff" />
			<path d={qrPath(matrix, margin)} fill="#000" />
		</svg>
	{:else if result}
		<p class="ca-qr__note" role="alert">{t().qrCode.tooLong}</p>
	{:else}
		<span class="ca-qr__placeholder" role="img" aria-busy="true" aria-label={t().qrCode.loading}></span>
	{/if}
	{#if expired && matrix}
		<div class="ca-qr__expired">
			<p class="ca-qr__note" role="status">{t().qrCode.expired}</p>
			{#if onrefresh}<button type="button" class="ca-qr__refresh" onclick={onrefresh}>{t().qrCode.refresh}</button>{/if}
		</div>
	{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-qr {
		position: relative;
		display: inline-block;
		box-sizing: border-box;
		inline-size: var(--ca-qr-size, 188px);
		aspect-ratio: 1;
		border-radius: var(--ca-radius-md);
		overflow: hidden;
	}
	.ca-qr__svg { display: block; inline-size: 100%; block-size: 100%; }
	.ca-qr[data-state="expired"] .ca-qr__svg { opacity: var(--ca-qr-svg-opacity, 0.15); }
	.ca-qr__placeholder {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		background: var(--ca-action-selected);
		animation: ca-qr-pulse var(--ca-duration-loop) var(--ca-ease-in-out-quart) infinite alternate;
	}
	.ca-qr__note {
		margin: 0;
		padding: var(--ca-space-3);
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
		text-align: center;
	}
	.ca-qr[data-state="error"] { display: inline-grid; place-items: center; border: var(--ca-border-width) solid var(--ca-outline-default); }
	.ca-qr__expired {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: var(--ca-space-2);
	}
	.ca-qr__expired .ca-qr__note { color: var(--ca-text-primary); font-weight: var(--ca-font-weight-semibold); }
	.ca-qr__refresh {
		min-block-size: var(--ca-control-height);
		padding-inline: var(--ca-space-4);
		border: var(--ca-border-width) solid var(--ca-outline-default);
		border-radius: var(--ca-radius-md);
		background: transparent;
		color: var(--ca-text-primary);
		font: inherit;
	}
	.ca-qr__refresh:hover { background: var(--ca-action-hover); }
	@media (pointer: coarse) { .ca-qr__refresh { min-block-size: var(--ca-touch-target); } }
	@keyframes ca-qr-pulse { from { opacity: 0.5; } to { opacity: 1; } }
	@media (prefers-reduced-motion: reduce) {
		.ca-qr__placeholder { animation: none; }
	}
}
</style>
