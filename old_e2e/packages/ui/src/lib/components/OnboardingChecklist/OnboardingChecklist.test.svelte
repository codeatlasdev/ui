<script lang="ts">
	import OnboardingChecklist, { type ChecklistStep } from "./OnboardingChecklist.svelte";

	let {
		role = "seller",
		restrict = false,
		ondismiss,
	}: { role?: string; restrict?: boolean; ondismiss?: () => void } = $props();

	let finished = $state<string[]>(["profile", "product"]);
	const base: Omit<ChecklistStep, "done">[] = [
		{ id: "profile", title: "Complete your profile" },
		{ id: "product", title: "Add a product" },
		{ id: "payout", title: "Set up payouts", roles: ["seller"], actionLabel: "Set up" },
		{ id: "ship", title: "Choose shipping", roles: ["seller"], actionLabel: "Choose" },
		{ id: "tour", title: "Take the tour", href: "#tour" },
		{ id: "invite", title: "Invite a teammate", roles: ["admin"] },
	];
	const steps = $derived(
		base.map((s) => ({ ...s, roles: restrict ? ["admin"] : s.roles, done: finished.includes(s.id) }))
	);
</script>

<OnboardingChecklist
	{steps}
	{role}
	title="Get started"
	{ondismiss}
	onstep={(s) => (finished = [...finished, s.id])}
/>
