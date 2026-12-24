import folioSmall from "~/assets/worlds/folio-small.webp";
// The place each product of the home page lives in: a picture in the product's own light and colour, generated for this
// page. Two sizes, so a phone does not load the one a desktop needs.
import folio from "~/assets/worlds/folio.webp";
import mesaSmall from "~/assets/worlds/mesa-small.webp";
import mesa from "~/assets/worlds/mesa.webp";
import relaySmall from "~/assets/worlds/relay-small.webp";
import relay from "~/assets/worlds/relay.webp";
import roveSmall from "~/assets/worlds/rove-small.webp";
import rove from "~/assets/worlds/rove.webp";
import strideSmall from "~/assets/worlds/stride-small.webp";
import stride from "~/assets/worlds/stride.webp";
import tideSmall from "~/assets/worlds/tide-small.webp";
import tide from "~/assets/worlds/tide.webp";
import torraSmall from "~/assets/worlds/torra-small.webp";
import torra from "~/assets/worlds/torra.webp";

export const WORLDS = {
	folio: [folioSmall, folio],
	mesa: [mesaSmall, mesa],
	relay: [relaySmall, relay],
	rove: [roveSmall, rove],
	stride: [strideSmall, stride],
	tide: [tideSmall, tide],
	torra: [torraSmall, torra],
} as const;
export type WorldId = keyof typeof WORLDS;

/** The light of each picture, top to bottom: what is there until the picture is. */
export const SKIES: Record<WorldId, string> = {
	folio: "#9a795b, #a38866, #a18564, #9f7952",
	mesa: "#282d23, #2d3427, #3a3b2f, #4b4237",
	relay: "#1e397c, #323f7a, #3e3453, #1c191c",
	rove: "#6f6572, #54494c, #3e3839, #453c44",
	stride: "#d4ab8f, #d9945f, #a26649, #6b452b",
	tide: "#608b80, #819a8c, #a6a89c, #b3ad9e",
	torra: "#714a2e, #785338, #624129, #71553e",
};
