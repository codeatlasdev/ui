import { registry } from "virtual:ca-stage-demos";

/** The demo at `<group>/<page>/<Variant>`. Rejects when there is none. */
export async function loadDemo(path: string) {
	const { components } = await registry();
	return (await components[`/src/demos/${path}.svelte`]()).default;
}
