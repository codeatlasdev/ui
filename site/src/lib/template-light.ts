import { theme as folio } from "../templates/auth/folio/theme.ts";
import { theme as rove } from "../templates/auth/rove/theme.ts";
import { theme as tide } from "../templates/auth/tide/theme.ts";
import { theme as docs } from "../templates/docs/theme.ts";
import { theme as errors } from "../templates/error/theme.ts";
import { theme as mesa } from "../templates/mesa/theme.ts";
import { theme as relay } from "../templates/relay/theme.ts";
import { theme as stride } from "../templates/stride/theme.ts";
import { theme as torra } from "../templates/torra/theme.ts";

/** Each screen stands in the light of its own product: the first path that matches. */
const LIGHTS = [
	["/templates/stride/", stride],
	["/templates/relay/", relay],
	["/templates/mesa/", mesa],
	["/templates/auth/sign-in-map/", rove],
	["/templates/auth/sign-up/", folio],
	["/templates/auth/", tide],
	["/templates/error/", errors],
	["/templates/docs/", docs],
	["/templates/", torra],
] as const;
export function lightOf(route: string): string {
	const color = LIGHTS.find(([path]) => route.startsWith(path))?.[1].presets?.[0]?.color;
	if (!color) throw new Error(`${route}: no theme colour for its picture`);
	return `--product:${color}`;
}
