import type { Component } from "svelte";

// One lazy chunk per demo: nothing is fetched until a card nears the viewport or the viewer opens that demo. This file
// is a build entry of its own (scripts/stage-demos.ts): import it only through `virtual:ca-stage-demos`.
export const components = import.meta.glob<{ default: Component }>("/src/demos/**/*.svelte");
