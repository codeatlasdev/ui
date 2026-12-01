// @codeatlasdev/ui/map/interact: picking and drawing for `<MapStage>`. Separate from `./map` so a
// stage that only shows a basemap and layers pays nothing for them. `MapDraw` previews the shape with
// `@deck.gl/layers` (an optional peer); `MapPick` needs a `pickable` deck.gl layer.

export type { MapEdit, MapVertex } from "../types.js";
export type { DraftPoint } from "./draft.js";
export { default as MapDraw } from "./MapDraw.svelte";
export { default as MapPick } from "./MapPick.svelte";
