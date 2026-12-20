import { onDestroy } from "svelte";

/**
 * Object URLs for the image files a component previews (`MessageComposer`, `FileUpload`): one per file, made the
 * first time it is asked for, revoked once the file leaves `files` and when the component is destroyed. Call it while
 * the component initialises. Returns the preview URL of a file, `undefined` for a file that is not an image.
 */
export function filePreviews(files: () => readonly File[]): (f: File) => string | undefined {
	const urls = new Map<File, string>();
	const revoke = (keep: (f: File) => boolean) => {
		for (const [f, url] of urls)
			if (!keep(f)) {
				URL.revokeObjectURL(url);
				urls.delete(f);
			}
	};
	$effect(() => {
		const now = new Set(files());
		revoke((f) => now.has(f));
	});
	onDestroy(() => revoke(() => false));
	return (f) => {
		if (!f.type.startsWith("image/")) return undefined;
		let url = urls.get(f);
		if (!url) urls.set(f, (url = URL.createObjectURL(f)));
		return url;
	};
}
