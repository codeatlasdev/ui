<script lang="ts">
	import Alert from "../../components/Alert/Alert.svelte";
	import Badge from "../../components/Badge/Badge.svelte";
	import Checkbox from "../../components/Checkbox/Checkbox.svelte";
	import Chip from "../../components/Chip/Chip.svelte";
	import Combobox from "../../components/Combobox/Combobox.svelte";
	import KpiCard from "../../components/KpiCard/KpiCard.svelte";
	import NumberField from "../../components/NumberField/NumberField.svelte";
	import Progress from "../../components/Progress/Progress.svelte";
	import RadioGroup from "../../components/RadioGroup/RadioGroup.svelte";
	import Select from "../../components/Select/Select.svelte";
	import Stat from "../../components/Stat/Stat.svelte";
	import StatusChip from "../../components/StatusChip/StatusChip.svelte";
	import Switch from "../../components/Switch/Switch.svelte";
	import TextField from "../../components/TextField/TextField.svelte";
	import TrendBadge from "../../components/TrendBadge/TrendBadge.svelte";

	// One of each display and input component with long, realistic content in a card-wide column (#1619):
	// what the text-zoom and text-spacing detectors judge of the library's own defaults.
	let { clipped = false, width = 320 }: { clipped?: boolean; width?: number } = $props();
	const long = "Receita recorrente mensal consolidada do trimestre fiscal";
	const options = [
		{ value: "a", label: "Atendimento prioritário para clientes do plano empresarial" },
		{ value: "b", label: "Suporte" },
	];
</script>

<main style="display: grid; gap: 16px; width: {width}px; padding: 16px">
	<StatusChip status="success" label="Integração em execução saudável (2 reinícios)" />
	<Badge tone="info" subtle>Aguardando aprovação da diretoria</Badge>
	<Chip label="Equipe de atendimento ao cliente" />
	<Stat label={long} value="1.284" unit="clientes" hint="12 a mais do que na semana anterior" trend={4.2} />
	<KpiCard title={long} value="R$ 48.920" hint="Meta do trimestre: R$ 60.000" trend={-2.4} />
	<Select label="Responsável pelo atendimento" value="a" {options} />
	<TextField label="Nome completo do responsável legal" value="Maria Aparecida de Oliveira Santos" description="Como consta no documento de identidade" />
	<NumberField label="Limite mensal de mensagens enviadas" value={2500} />
	<Combobox label="Departamento responsável" value="a" {options} />
	<Alert severity="warning" title="Atenção ao vencimento">A assinatura do plano empresarial vence em três dias úteis e será renovada automaticamente.</Alert>
	<Checkbox label="Aceito os termos de uso e a política de privacidade da plataforma" />
	<Switch label="Receber notificações por e-mail sobre alterações na conta" />
	<RadioGroup
		aria-label="Plano"
		value="a"
		items={[
			{ value: "a", label: "Plano empresarial com suporte prioritário" },
			{ value: "b", label: "Plano básico" },
		]}
	/>
	<Progress value={40} label="Importação de contatos em andamento" />
	<TrendBadge value={12.5} />
	{#if clipped}
		<div style="width: 260px; overflow: hidden; white-space: nowrap">Fechamento do trimestre fiscal</div>
	{/if}
</main>
