/** The live examples `demos-a11y` checks: every `.svelte` file under `site/src/demos`, less the exceptions. */
import { join } from "node:path";

export const DEMOS = join(import.meta.dir, "../../../../site/src/demos");

/** Examples happy-dom cannot render, each with its reason. A file named here must exist. */
export const EXCEPTIONS: Record<string, string> = {
	"navigation/loading-boundary/Report.svelte":
		"not an example: the suspending child of Delayed.svelte, which needs its `load` prop",
};

export const allDemos = () => [...new Bun.Glob("**/*.svelte").scanSync(DEMOS)].sort();

export const demoFiles = () => allDemos().filter((f) => !(f in EXCEPTIONS));
