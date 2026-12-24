import { safeColor } from "./safe-color.js";

/** Formats `Image` can offer as `<source>`s, most efficient first. */
export type ImageFormat = "avif" | "webp";

/** Builds the URL of one resized file: `(source, width, format?)`. Without a format the source's own format stays. */
export type ImageVariantUrl = (src: string, width: number, format?: ImageFormat) => string;

/** The widths `Image` generates when you do not choose: phone, tablet, desktop. */
export const IMAGE_WIDTHS: readonly number[] = [320, 640, 960];

/**
 * The default file naming: the width goes before the extension and the format replaces it, so
 * `/img/hero.jpg` at 640 wide in avif is `/img/hero-640.avif`. A query string and a hash are kept.
 */
export const imageVariantUrl: ImageVariantUrl = (src, width, format) => {
	const tail = src.search(/[?#]/);
	const path = tail < 0 ? src : src.slice(0, tail);
	const rest = tail < 0 ? "" : src.slice(tail);
	const dot = path.lastIndexOf(".");
	const hasExt = dot > path.lastIndexOf("/") + 1;
	const base = hasExt ? path.slice(0, dot) : path;
	const ext = format ? `.${format}` : hasExt ? path.slice(dot) : "";
	return `${base}-${width}${ext}${rest}`;
};

/**
 * `srcset` for one source and a list of widths: `/a-320.avif 320w, /a-640.avif 640w, /a-960.avif 960w`.
 * Widths are sorted, deduplicated and anything that is not a positive number is dropped.
 *
 * imageSrcset("/img/hero.jpg", undefined, "avif")
 */
export function imageSrcset(
	src: string,
	widths: readonly number[] = IMAGE_WIDTHS,
	format?: ImageFormat,
	variant: ImageVariantUrl = imageVariantUrl
): string {
	const list = [...new Set(widths.filter((w) => w > 0 && Number.isFinite(w)))].sort(
		(a, b) => a - b
	);
	return list.map((w) => `${variant(src, w, format)} ${w}w`).join(", ");
}

/**
 * The `background` shorthand for an `Image` placeholder: a CSS colour stays as it is (anything that is not one
 * value is dropped) and an image URL (`data:`, `blob:`, `http(s):`, or a path) covers the box.
 */
export function placeholderBackground(placeholder: string): string | undefined {
	if (!/^(data:|blob:|https?:|\/|\.{1,2}\/)/.test(placeholder))
		return safeColor(placeholder, "Image placeholder");
	return `url("${placeholder.replace(/["\\\n\r\f]/g, (c) => encodeURIComponent(c))}") center / cover no-repeat`;
}
