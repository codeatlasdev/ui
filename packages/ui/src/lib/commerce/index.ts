// ─── @codeatlasdev/ui/commerce ────────────────────────────────────────────────
// Store blocks: ProductCard, QtyStepper, PriceTiers, CartSummary, FreeShippingBar. Prices come from the
// server in minor units and are only shown; nothing in this subpath prices an order.

export type { SummaryLine } from "./CartSummary.svelte";
export { default as CartSummary } from "./CartSummary.svelte";
export { default as FreeShippingBar } from "./FreeShippingBar.svelte";
export type { PriceTier, QtyRules } from "./model.js";
export { currentTier, shippingProgress, snapQty, stepQty, tierRanges } from "./model.js";
export { default as PriceTiers } from "./PriceTiers.svelte";
export { default as ProductCard } from "./ProductCard.svelte";
export { default as QtyStepper } from "./QtyStepper.svelte";
