// Astro middleware registered by `caAeo` (see integrations/astro/index.ts): serves the `llms.txt` files, answers
// `Accept: text/markdown` with the page's twin and adds the discovery link to HTML pages that have one.
import { llms, twins } from "virtual:codeatlas-ui/aeo";
import { aeoHandle } from "../../seo/aeo.js";

const handle = aeoHandle({ llms, twins });

/** @type {import("astro").MiddlewareHandler} */
export const onRequest = (context, next) => handle(context, next);
