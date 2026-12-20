/**
 * Preload of the server-render layer (`bun run --cwd packages/ui test:ssr`, #1920): components rendered through
 * `svelte/server`, to prove nothing leaks between requests and the server HTML holds what hydration expects. The
 * DOM layer's loader with `generate: "server"`, and no window: `document` stays undefined, as on a server.
 */
import { afterEach, expect } from "bun:test";
import { registerSvelteLoader } from "../svelte-loader.ts";

registerSvelteLoader("server");

afterEach(() => {
	expect.hasAssertions();
});
