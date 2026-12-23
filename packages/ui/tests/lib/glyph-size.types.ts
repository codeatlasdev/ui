// Type test, checked by svelte-check (packages/ui tsconfig); no runtime part. #2688.
import type { ComponentProps } from "svelte";
import type { BrandMark, PrintMark, Spinner } from "../../src/lib/index.ts";

type Size = ComponentProps<typeof Spinner>["size"];

export const names: Size[] = ["sm", "md", "lg", 20, "1.5em", "2rem", "18px", "var(--ca-space-5)"];
// @ts-expect-error not a name of the kit nor a length: it filled its container
export const word: Size = "huge";
// @ts-expect-error a number in quotes needs its unit
export const bare: Size = "20";
// @ts-expect-error the marks share the type
export const brand: ComponentProps<typeof BrandMark>["size"] = "huge";
// @ts-expect-error the marks share the type
export const print: ComponentProps<typeof PrintMark>["size"] = "huge";
