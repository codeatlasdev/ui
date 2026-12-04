<script lang="ts">
  import BillingScreen from '../_shared/BillingScreen.svelte';

  const currentPlan = {
    name:     'Pro',
    price:    '$79',
    cycle:    'por mês',
    nextBill: '22 out. 2026',
    features: ['Usuários ilimitados', '100 GB de armazenamento', 'Suporte prioritário', 'Análises avançadas'],
  };

  const invoices = [
    { id: 'INV-0024', date: '1 set. 2026', amount: '$79,00', status: 'paid' },
    { id: 'INV-0023', date: '1 ago. 2026', amount: '$79,00', status: 'paid' },
    { id: 'INV-0022', date: '1 jul. 2026', amount: '$79,00', status: 'paid' },
    { id: 'INV-0021', date: '1 jun. 2026', amount: '$79,00', status: 'paid' },
    { id: 'INV-0020', date: '1 mai. 2026', amount: '$79,00', status: 'paid' },
    { id: 'INV-0019', date: '1 abr. 2026', amount: '$59,00', status: 'paid' },
  ];

  const plans = [
    {
      name: 'Free', price: '$0', cycle: '/mês', current: false,
      features: ['Até 3 usuários', '5 GB de armazenamento', 'Suporte da comunidade'],
    },
    {
      name: 'Pro', price: '$79', cycle: '/mês', current: true,
      features: ['Usuários ilimitados', '100 GB de armazenamento', 'Suporte prioritário', 'Análises avançadas'],
    },
    {
      name: 'Team', price: '$199', cycle: '/mês', current: false,
      features: ['Tudo do Pro', '1 TB de armazenamento', 'Gerente de conta dedicado', 'Integrações sob medida', 'SLA de 99,9%'],
    },
  ];

  const usage = [
    { label: 'Usuários',      used: 12,    limit: 'Ilimitado', pct: undefined },
    { label: 'Armazenamento', used: 82,    limit: '100 GB',    pct: 82        },
    { label: 'Chamadas API',  used: 48500, limit: '100.000',   pct: 49        },
    { label: 'Deploys',       used: 23,    limit: '100',       pct: 23        },
  ];
</script>

<BillingScreen {currentPlan} {invoices} {plans} {usage} locale="pt-BR"
  copy={{
    description: 'Plano, uso e faturas.', upgradeCta: 'Fazer upgrade',
    kpiSpend: 'Gasto mensal', kpiUsers: 'Usuários ativos', kpiStorage: 'Armazenamento', kpiApi: 'Chamadas API', kpiApiValue: '48,5k',
    currentPlanDesc: 'Seu plano ativo e a próxima cobrança.', nextLabel: 'Próxima cobrança:', changePlan: 'Mudar plano',
    paymentDesc: 'Cartão cadastrado para as cobranças.', cardholder: 'Titular', expires: 'Validade',
    usageDesc: 'Consumo do período atual.', noLimit: 'Sem limite',
    plansTitle: 'Escolha seu plano', currentChip: 'Atual',
    paid: 'Pago', failed: 'Falhou',
  }}
/>
