import { onDestroy } from "svelte";
import { copyButton } from "../../i18n/groups/copyButton.js";
import { useMessages } from "../../i18n/state.svelte.js";
import { toast } from "../../stores/toast.svelte.js";
import { announce } from "../../utils/announce.js";
import { copyToClipboard } from "../../utils/clipboard.js";

interface CopyOptions {
	value: string;
	/** Success toast; none without it. */
	toast?: string;
	oncopy?: (value: string) => void;
}

/** The copy action of `CopyButton` and `CopyText`: `copied` for two seconds, announced, and a failure is said. */
export function useCopy(options: () => CopyOptions) {
	const t = useMessages(copyButton);
	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(timer));

	async function copy() {
		const { value, toast: message, oncopy } = options();
		if (!(await copyToClipboard(value))) {
			announce(t().copyButton.failed);
			toast.error(t().copyButton.failed);
			return;
		}
		copied = true;
		announce(t().copyButton.copied);
		clearTimeout(timer);
		timer = setTimeout(() => (copied = false), 2000);
		if (message) toast.success(message);
		oncopy?.(value);
	}

	return {
		get copied() {
			return copied;
		},
		copy,
		/** "Copy", in the reader's language. */
		get label() {
			return t().copyButton.label;
		},
	};
}
