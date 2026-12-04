<script lang="ts">
	import { Download } from "@lucide/svelte";
	import Button from "../Button/Button.svelte";
	import Card from "../Card/Card.svelte";
	import Screen, { type ScreenAction, type ScreenDecision, type ScreenKind } from "./Screen.svelte";

	type Props = {
		kind?: ScreenKind;
		reason?: string;
		title?: string;
		id?: string;
		/** Labels of the secondary actions, in order. */
		secondary?: string[];
		/** Labels of the destructive actions; each asks before it runs. */
		destructive?: string[];
		primary?: boolean;
		/** A second filled button in the body: the screen then shows two prominent actions. */
		bodyPrimary?: boolean;
		/** Every action that ran, by label. */
		log?: string[];
		/** Every `ondecisions` call. */
		seen?: ScreenDecision[][];
	};
	let {
		kind = "record",
		reason,
		title = "Acme Corp renewal",
		id = "d1f21275",
		secondary = ["Export", "Duplicate", "Archive", "Share"],
		destructive = ["Delete deal"],
		primary = true,
		bodyPrimary = false,
		log = [],
		seen = [],
	}: Props = $props();

	const action = (label: string, extra: Partial<ScreenAction> = {}): ScreenAction => ({
		id: label.toLowerCase().replaceAll(" ", "-"),
		label,
		run: () => {
			log.push(label);
		},
		...extra,
	});
</script>

<main>
	<Screen
		{kind}
		{reason}
		entity={{ title, id, type: "Deal" }}
		primary={primary ? action("Save", { icon: Download }) : undefined}
		secondary={secondary.map((l) => action(l))}
		destructive={destructive.map((l) => action(l, { confirm: `${l}?` }))}
		status={[
			{ tone: "warning", label: "Overdue invoice" },
			{ tone: "info", label: "Renewal in 30 days" },
		]}
		ondecisions={(d) => seen.push(d)}
	>
		<Card title="Summary">
			<p>Owner: Ana Souza. Stage: negotiation. Next step: send the revised proposal.</p>
			{#if bodyPrimary}<Button>Send proposal</Button>{/if}
		</Card>
	</Screen>
</main>
