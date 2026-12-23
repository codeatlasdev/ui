// Mount a component in a `bun test` run that preloads `@codeatlasdev/ui/testing/bun`.

import { type Component, type ComponentProps, flushSync, mount, unmount } from "svelte";

const mounted = new Set<() => void>();

/** Mounts `component` into its own container in `<body>`, with effects already run. Unmounted after the test. */
export function render<C extends Component<any>>(
	component: C,
	props?: ComponentProps<C>
): { container: HTMLElement; unmount: () => void } {
	const container = document.body.appendChild(document.createElement("div"));
	const instance = mount(component as Component<any>, {
		target: container,
		props: props ?? {},
	});
	const remove = () => {
		if (!mounted.delete(remove)) return;
		void unmount(instance);
		container.remove();
	};
	mounted.add(remove);
	flushSync();
	return { container, unmount: remove };
}

/** Unmounts everything `render` mounted and empties `<body>`. The preload runs it after each test. */
export function cleanup(): void {
	for (const remove of mounted) remove();
	document.body.replaceChildren();
}
