// No imports: the theme init script reads the key too.
/** Holds `{"--ca-density": "0.75"}`: the init script replays it like a runtime token. */
export const DENSITY_KEY = "ca-density";
/** What `--ca-density` takes for each choice. */
export const DENSITY_VALUES = { comfortable: "1", compact: "0.75" } as const;
