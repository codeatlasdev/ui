let cached: boolean | undefined;

/**
 * Whether this browser can create a WebGL or WebGL2 context. Probed once with a throwaway canvas (and the
 * context released at once, so it never counts against the page's limit); `false` on the server.
 */
export function webglAvailable(): boolean {
	if (typeof document === "undefined") return false;
	if (cached !== undefined) return cached;
	try {
		const canvas = document.createElement("canvas");
		const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as
			| WebGLRenderingContext
			| WebGL2RenderingContext
			| null;
		cached = gl !== null;
		gl?.getExtension("WEBGL_lose_context")?.loseContext();
	} catch {
		cached = false;
	}
	return cached;
}

/** Forgets the probe's answer. For tests. */
export function forgetWebglProbe(): void {
	cached = undefined;
}
