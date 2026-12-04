<script lang="ts">
	import { Package, Settings } from "@lucide/svelte";
	import RankedBar from "../../charts/RankedBar.svelte";
	import Badge from "../../components/Badge/Badge.svelte";
	import Button from "../../components/Button/Button.svelte";
	import Card from "../../components/Card/Card.svelte";
	import ConversationItem from "../../components/ConversationItem/ConversationItem.svelte";
	import DeviceList from "../../components/DeviceList/DeviceList.svelte";
	import EditableRow from "../../components/EditableRow/EditableRow.svelte";
	import KpiCard from "../../components/KpiCard/KpiCard.svelte";
	import KpiGrid from "../../components/KpiGrid/KpiGrid.svelte";
	import PropertyList from "../../components/PropertyList/PropertyList.svelte";
	import PropertyRow from "../../components/PropertyList/PropertyRow.svelte";
	import RecordCell from "../../components/RecordList/RecordCell.svelte";
	import RecordList from "../../components/RecordList/RecordList.svelte";
	import RecordRow from "../../components/RecordList/RecordRow.svelte";
	import SettingGroup from "../../components/SettingItem/SettingGroup.svelte";
	import SettingItem from "../../components/SettingItem/SettingItem.svelte";
	import Stat from "../../components/Stat/Stat.svelte";
	import TextField from "../../components/TextField/TextField.svelte";
	import Timeline from "../../components/Timeline/Timeline.svelte";

	// The display components with the long, realistic pt-BR content of the shop screens of the AX eval (#1657):
	// what the text-zoom and text-spacing detectors judge of the library's own defaults. `which` mounts one
	// component per run, `width` puts it in a column of that width (a label that fits at 100% and not at x2).
	type Which =
		| "kpi-grid"
		| "kpi-card"
		| "stat"
		| "ranked-bar"
		| "property-list"
		| "timeline"
		| "card-header"
		| "form-card"
		| "badge-rows"
		| "record-list"
		| "feed-rows"
		| "device-list"
		| "editable-row";
	let { which, width }: { which: Which; width?: number } = $props();

	const products = [
		{ label: "Tênis urbano 38 · 96", value: 44150 },
		{ label: "Mochila impermeável 25 L · 71", value: 37318 },
		{ label: "Camiseta básica algodão M · 210", value: 18879 },
		{ label: "Boné aba curva · 88", value: 7832 },
	];
	const brl = (v: number) => `R$ ${new Intl.NumberFormat("pt-BR").format(v)}`;
	const history = [
		{ label: "Pedido criado", date: "28/11/2026 09:12", description: "Pedido #1042 criado por Ana Souza pelo aplicativo da loja, com pagamento no cartão e entrega grátis" },
		{ label: "Pagamento confirmado", date: "28/11/2026 09:14", variant: "success" as const, meta: "cartão final 4242", description: "A operadora aprovou a cobrança de R$ 1.240,00 à vista e liberou o pedido para separação no estoque" },
		{ label: "Estoque do Tênis urbano 38 abaixo de 10 unidades", date: "28/11/2026 12:20", variant: "warning" as const, description: "Reposição sugerida de 40 unidades junto ao fornecedor principal da região sudeste" },
		{ label: "Pedido aguardando envio", date: "28/11/2026 13:48", description: "O pessoal do estoque ainda não marcou este pedido como enviado" },
	];
</script>

<main style="display: grid; gap: 16px; padding: 16px{width ? `; width: ${width}px; box-sizing: border-box` : ''}">
	{#if which === "kpi-grid"}
		<KpiGrid>
			<KpiCard title="Faturamento" value="R$128,450.00" trend={12.4} hint="contra o mês passado" />
			<KpiCard title="Pedidos" value="342" trend={8.1} hint="contra o mês passado" />
			<KpiCard title="Ticket médio" value="R$ 375,58" trend={3.9} hint="contra o mês passado" />
			<KpiCard title="Taxa de conversão" value="2,8%" trend={-0.3} hint="pontos percentuais" />
		</KpiGrid>
		<KpiGrid variant="strip">
			<KpiCard title="Faturamento" value="R$128,450.00" trend={12.4} />
			<KpiCard title="Pedidos" value="342" trend={8.1} />
			<KpiCard title="Ticket médio" value="R$ 375,58" trend={3.9} />
			<KpiCard title="Taxa de conversão" value="2,8%" trend={-0.3} />
		</KpiGrid>
	{:else if which === "kpi-card"}
		<KpiCard title="Faturamento" value="R$128,450.00" trend={12.4} />
		<KpiCard title="Faturamento do mês" value="R$ 128.450,00" unit="BRL" trend={12.4} icon={Package} hint="12,4% a mais do que no mês passado" />
		<KpiCard title="Faturamento" value="R$ 128.450,00" trend={12.4} iconStyle="tile" icon={Package} />
	{:else if which === "stat"}
		<Stat label="Faturamento do mês" value="R$128,450.00" trend={12.4} hint="contra o mês passado" />
		<Stat label="Taxa de conversão" value="2,8" unit="%" trend={-0.3} size="sm" align="center" />
		<Stat label="Tempo médio de resposta ao cliente" value="1h 12min" labelPlacement="below" labelCase="sentence" />
	{:else if which === "ranked-bar"}
		<RankedBar label="Produtos mais vendidos" items={products} format={brl} />
		<RankedBar label="Vendas" items={products.map((p) => ({ ...p, label: `${p.label} vendas no mês de novembro` }))} />
	{:else if which === "property-list"}
		<PropertyList label="Detalhes do pedido" count={6}>
			<PropertyRow label="Pedido feito em">{#snippet value()}28/11/2026 às 09:12{/snippet}</PropertyRow>
			<PropertyRow label="Endereço de entrega">{#snippet value()}Rua das Acácias, 120, apto 42, Pinheiros, São Paulo - SP, 05422-010{/snippet}</PropertyRow>
			<PropertyRow label="Forma de pagamento">{#snippet value()}Cartão final 4242{/snippet}</PropertyRow>
			<PropertyRow label="Previsão de entrega estimada">{#snippet value()}3 dias úteis{/snippet}</PropertyRow>
		</PropertyList>
		<PropertyList label="Informações complementares do pedido e do cliente" collapsible density="compact">
			{#snippet actions()}<Button variant="text" size="sm">Editar</Button>{/snippet}
			<PropertyRow label="Observações do cliente">{#snippet value()}Deixar com o porteiro{/snippet}</PropertyRow>
		</PropertyList>
	{:else if which === "timeline"}
		<Timeline items={history} />
	{:else if which === "card-header"}
		<Card title="Mais vendidos no mês" headingLevel={2}>
			{#snippet headerActions()}<Button variant="text" size="sm">Ver todos os produtos</Button>{/snippet}
			<p>Tênis urbano 38, Mochila impermeável 25 L e Camiseta básica algodão M lideram as vendas.</p>
		</Card>
		<Card title="Resumo do pedido #1042 feito por Ana Souza em 28/11/2026">
			{#snippet headerActions()}<Badge tone="success" subtle>Pago</Badge><Button variant="outlined" size="sm">Marcar como enviado</Button>{/snippet}
			<p>Total de R$ 1.240,00.</p>
		</Card>
	{:else if which === "form-card"}
		<Card title="Perfil" headingLevel={2} gap="md">
			<TextField label="Nome" value="Maria Aparecida de Oliveira Santos" required />
			<TextField label="E-mail" value="maria.santos@example.com" required />
			<Button>Salvar perfil</Button>
		</Card>
	{:else if which === "badge-rows"}
		<Badge tone="success" subtle dot>Pagamento confirmado</Badge>
		<Badge tone="warning" subtle>Estoque abaixo de 10 unidades</Badge>
		<Badge tone="info" size="md">Aguardando aprovação da diretoria financeira</Badge>
		<Badge tone="danger">Cancelado pelo cliente</Badge>
		<Card title="Pedidos">
			<div style="display: flex; align-items: center; gap: 8px">
				<span>Pedido #1042 · Ana Souza</span><Badge tone="success" subtle>Pago</Badge>
			</div>
			<div style="display: flex; align-items: center; gap: 8px">
				<span>Pedido #1041 · Bruno Lima</span><Badge tone="warning" subtle>Aguardando pagamento</Badge>
			</div>
		</Card>
	{:else if which === "record-list"}
		<RecordList columns="minmax(0,1.4fr) minmax(0,1fr) 6rem" actions labels={["Cliente", "Último pedido", "Total"]} aria-label="Clientes">
			{#each ["Ana Souza", "Marina Teixeira de Albuquerque Cavalcanti", "Bruno Lima"] as name (name)}
				<RecordRow>
					{#snippet identity()}{name}{/snippet}
					<RecordCell label="Último pedido">Mochila impermeável 25 L</RecordCell>
					<RecordCell label="Total">R$ 1.240,00</RecordCell>
					{#snippet actions()}<Button variant="text" size="sm" aria-label="Abrir"><Settings size={16} /></Button>{/snippet}
				</RecordRow>
			{/each}
		</RecordList>
	{:else if which === "feed-rows"}
		<ConversationItem title="Marina Teixeira de Albuquerque Cavalcanti" time="14:32" preview="Obrigada! O pedido chegou direitinho e no prazo combinado" unread={3} />
		<ConversationItem title="Pedido #1041 criado por Bruno Lima" time="13:48" preview="Aguardando confirmação do pagamento pela operadora do cartão" active>
			{#snippet meta()}<Badge tone="warning" subtle>Aguardando pagamento</Badge>{/snippet}
		</ConversationItem>
		<SettingGroup>
			<SettingItem label="Receber notificações por e-mail sobre alterações na conta" description="Enviamos um resumo diário com os pedidos pagos e os cancelados" href="#a" />
			<SettingItem label="Idioma e fuso horário do workspace" onclick={() => {}} />
		</SettingGroup>
	{:else if which === "device-list"}
		<DeviceList
			current="a"
			ondisable={() => {}}
			devices={[
				{ id: "a", name: "iPhone de Matheus de Jesus (Safari)", detail: "iOS 19, visto hoje às 14:32" },
				{ id: "b", name: "Notebook do escritório de São Paulo", detail: "macOS, visto ontem às 18:05" },
			]}
		/>
	{:else if which === "editable-row"}
		<EditableRow label="Editar Perdido por preço">
			{#snippet summary()}Perdido por preço e prazo de entrega{/snippet}
			<TextField label="Nome do motivo" value="Perdido por preço" />
			{#snippet actions()}<Button variant="text" size="sm">Excluir</Button>{/snippet}
		</EditableRow>
	{/if}
</main>
