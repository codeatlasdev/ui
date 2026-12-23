import { DEV } from "esm-env";
import { devWarn } from "./dev-warn.js";

/**
 * Dev-only: after mount, warn once when the shell's `brand` snippet holds a link or button smaller than
 * `--ca-touch-target` on a coarse pointer. Set `brandHref` instead: the shell then owns the link and its 44px hit area.
 */
export function warnSmallBrand(wrappers: Iterable<Element>): void {
	if (!DEV || !matchMedia("(pointer: coarse)").matches) return;
	for (const wrapper of wrappers) {
		const { width = 0, height = 0 } =
			wrapper.querySelector("a[href], button")?.getBoundingClientRect() ?? {};
		const min = parseFloat(getComputedStyle(wrapper).getPropertyValue("--ca-touch-target"));
		if (width && height && Math.min(width, height) < min)
			devWarn(
				"small-shell-brand",
				`AppShellLayout brand: a link or button of ${width}x${height}px is under ${min}px. Set brandHref and brandLabel.`
			);
	}
}
