<script lang="ts">
	import type { ComposerSuggestion, ComposerTrigger, FileRejection } from "./composer.js";
	import ComposerReply from "./ComposerReply.svelte";
	import MessageComposer from "./MessageComposer.svelte";
	import TypingIndicator from "./TypingIndicator.svelte";

	interface Props {
		sendOn?: "enter" | "mod-enter" | "auto";
		onsend?: (text: string, files: File[]) => void;
		ontyping?: () => void;
		draftKey?: string;
		maxLength?: number;
		maxRows?: number;
		disabled?: boolean;
		disabledReason?: string;
		streaming?: boolean;
		onstop?: () => void;
		withReply?: boolean;
		withTriggers?: boolean;
		attach?: boolean;
		accept?: string;
		maxSize?: number;
		maxFiles?: number;
		onfilesrejected?: (r: FileRejection[]) => void;
		onescape?: () => void;
		oneditlast?: () => void;
		initial?: string;
		onselect?: (item: ComposerSuggestion) => void;
		slow?: boolean;
	}
	let {
		sendOn,
		onsend,
		ontyping,
		draftKey,
		maxLength,
		maxRows,
		disabled,
		disabledReason,
		streaming,
		onstop,
		withReply = false,
		withTriggers = false,
		attach,
		accept,
		maxSize,
		maxFiles,
		onfilesrejected,
		onescape,
		oneditlast,
		initial = "",
		onselect,
		slow = false,
	}: Props = $props();

	// svelte-ignore state_referenced_locally
	let value = $state(initial);
	let files = $state<File[]>([]);
	let release = () => {};
	const gate = new Promise<void>((r) => {
		release = r;
	});
	export const letSlowAnswerIn = () => release();
	export const text = () => value;
	export const held = () => files;

	const people: ComposerSuggestion[] = [
		{ id: 1, label: "Ana", hint: "Design" },
		{ id: 2, label: "Anderson", hint: "Sales" },
		{ id: 3, label: "Bruno", hint: "Dev" },
	];
	const triggers: ComposerTrigger[] = [
		{
			char: "@",
			label: "People",
			items: async (q) => {
				if (slow && q === "a") await gate;
				return people.filter((p) => p.label.toLowerCase().startsWith(q.toLowerCase()));
			},
			onselect: (i) => onselect?.(i),
		},
		{
			char: ":",
			items: (q) => (q.startsWith("s") ? [{ id: "smile", label: "smile" }] : []),
			insert: (i) => `:${i.label}: `,
		},
	];
</script>

{#snippet banner()}<ComposerReply author="Ana" onclose={() => onescape?.()}>See the logs</ComposerReply>{/snippet}

<div style="display:flex;flex-direction:column;justify-content:flex-end;block-size:420px;inline-size:420px">
	<TypingIndicator names={[]} />
	<MessageComposer
		bind:value
		bind:files
		{sendOn}
		{onsend}
		{ontyping}
		{draftKey}
		{maxLength}
		{maxRows}
		{disabled}
		{disabledReason}
		{streaming}
		{onstop}
		{attach}
		{accept}
		{maxSize}
		{maxFiles}
		{onfilesrejected}
		{onescape}
		{oneditlast}
		triggers={withTriggers ? triggers : []}
		banner={withReply ? banner : undefined}
	/>
</div>
