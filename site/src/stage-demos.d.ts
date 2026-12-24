declare module "virtual:ca-stage-demos" {
	export const registry: () => Promise<typeof import("./components/gallery/demo-registry")>;
}
