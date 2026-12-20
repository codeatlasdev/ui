import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * The built package (`bun run build`). A test that reads it skips until it exists (`built`); `validate` builds it
 * first. Resolve it only from here: `"../dist"` next to a test in a subfolder points at `tests/dist` and skips the
 * test forever (#1990).
 */
export const DIST = resolve(import.meta.dir, "../../dist");

/** True when `bun run build` produced every named file of `dist/`. */
export const built = (...files: string[]) => files.every((f) => existsSync(join(DIST, f)));
