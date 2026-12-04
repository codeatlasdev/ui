import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import { toast } from "../../stores/toast.svelte.js";
import Host from "./ToastFromEffect.test.svelte";

// #1478: `toast.*` is a command. Called inside an `$effect`, it must not make the effect depend on the
// toast list it writes: with svelte 5.59 that read-then-write looped (effect_update_depth_exceeded) and
// froze the page that raised a toast on mount.
afterEach(() => {
	for (const t of [...toast.items]) toast.remove(t.id);
	vi.restoreAllMocks();
});

describe("toast from an effect (#1478)", () => {
	it("raises one toast and does not loop", async () => {
		const errors: unknown[] = [];
		const onError = (e: ErrorEvent) => errors.push(e.message);
		window.addEventListener("error", onError);
		const screen = await render(Host, {});
		await settled();
		window.removeEventListener("error", onError);
		expect(errors.filter((m) => /effect_update_depth_exceeded/.test(String(m)))).toEqual([]);
		expect(toast.items.filter((t) => t.message === "Review sent")).toHaveLength(1);
		screen.unmount();
		await settled();
		expect(toast.items.filter((t) => t.message === "Review sent")).toHaveLength(0);
	});
});
