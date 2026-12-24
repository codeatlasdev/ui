import "../_helpers/studio-package.js";
import { expect, it } from "bun:test";
import { contrastFailures } from "../_helpers/studio-contrast.js";

const { randomLook, directionOf } =
	await import("../../../../site/src/components/theme/generate.js");

// `CA_SEEDS=from:to` runs one slice, so slices can run side by side while iterating.
const [from = 0, to = 5000] = (process.env.CA_SEEDS?.split(":") ?? []).map(Number);

it("5000 surprise themes pass contrast in light and dark", () => {
	const failures: string[] = [];
	for (let seed = from; seed < to && failures.length < 20; seed++) {
		const state = randomLook(seed);
		for (const line of contrastFailures(state))
			failures.push(`seed ${seed} ${directionOf(state)?.id}: ${line}`);
	}
	expect(failures).toEqual([]);
}, 180_000);
