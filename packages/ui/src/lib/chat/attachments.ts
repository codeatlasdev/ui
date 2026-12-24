// Files into AG-UI content parts. A large photo is shrunk first; one the browser cannot decode goes unchanged.
import type { AttachmentOptions, ContentPart } from "./types.js";

async function shrink(file: File, side: number): Promise<File> {
	if (
		!/^image\/(jpeg|png|webp)$/.test(file.type) ||
		file.size <= 1_000_000 ||
		typeof createImageBitmap === "undefined"
	)
		return file;
	try {
		const bitmap = await createImageBitmap(file);
		const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
		const canvas = document.createElement("canvas");
		canvas.width = Math.round(bitmap.width * scale);
		canvas.height = Math.round(bitmap.height * scale);
		canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		bitmap.close();
		const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
		return blob ? new File([blob], file.name, { type: blob.type }) : file;
	} catch {
		return file;
	}
}

async function base64(file: File): Promise<string> {
	const bytes = new Uint8Array(await file.arrayBuffer());
	let binary = "";
	for (let i = 0; i < bytes.length; i += 0x8000)
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(binary);
}

export async function contentParts(
	files: readonly File[],
	options: AttachmentOptions | undefined,
	signal: AbortSignal,
	onprogress: (fraction: number) => void = () => {}
): Promise<ContentPart[]> {
	const sent = files.map(() => 0);
	const report = (i: number, fraction: number) => {
		sent[i] = fraction;
		onprogress(sent.reduce((a, b) => a + b, 0) / files.length);
	};
	return Promise.all(
		files.map(async (original, i): Promise<ContentPart> => {
			const file = await shrink(original, options?.maxImageSide ?? 1600);
			const mimeType = file.type || "application/octet-stream";
			const kind = /^(image|audio|video)\//.exec(mimeType)?.[1] as
				| "image"
				| "audio"
				| "video"
				| undefined;
			const type = kind ?? "document";
			const metadata = { name: file.name };
			if (!options?.upload)
				return {
					type,
					source: { type: "data", value: await base64(file), mimeType },
					metadata,
				};
			const uploaded = await options.upload(file, {
				signal,
				onprogress: (fraction) => report(i, fraction),
			});
			report(i, 1);
			return {
				type,
				source: { type: "url", value: uploaded.url, mimeType: uploaded.mimeType ?? mimeType },
				metadata,
			};
		})
	);
}
