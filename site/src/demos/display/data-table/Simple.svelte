<script lang="ts">
  import { StatusChip, UserCell } from '@codeatlasdev/ui';
  import { DataTable, createCaColumnHelper } from '@codeatlasdev/ui/table';
  import { renderComponent } from '@tanstack/svelte-table';

  // Invoices of a small bike repair shop.
  const STATUS = {
    paid: { status: 'success', label: 'Paid' },
    due: { status: 'warning', label: 'Due' },
    late: { status: 'error', label: 'Overdue' },
  } as const;
  type Invoice = { customer: string; job: string; due: string; amount: number; status: keyof typeof STATUS };

  const data: Invoice[] = [
    { customer: 'Priya Raman', job: 'Canvas pannier', due: '2026-03-02', amount: 89, status: 'paid' },
    { customer: 'Marcus Bell', job: 'Full service', due: '2026-03-04', amount: 145, status: 'due' },
    { customer: 'Inês Duarte', job: 'Rear wheel rebuild', due: '2026-02-20', amount: 212.5, status: 'late' },
    { customer: 'Tom Okafor', job: 'Brake pads', due: '2026-03-09', amount: 64, status: 'due' },
    { customer: 'Sofia Lindqvist', job: 'Cargo bike tune-up', due: '2026-02-27', amount: 180, status: 'paid' },
    { customer: 'Daniel Moreau', job: 'Chain and cassette', due: '2026-02-18', amount: 118.4, status: 'late' },
  ];

  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

  const col = createCaColumnHelper<Invoice>();
  const columns = col.columns([
    col.accessor('customer', {
      header: 'Customer',
      meta: { mobile: 'title' },
      cell: ({ row }) => renderComponent(UserCell, { name: row.original.customer, note: row.original.job, size: 'md' }),
    }),
    col.accessor('status', {
      header: 'Status',
      meta: { mobile: 'subtitle' },
      cell: ({ row }) => renderComponent(StatusChip, { ...STATUS[row.original.status], role: 'none' }),
    }),
    col.accessor('due', { header: 'Due', meta: { align: 'end' }, cell: (c) => day.format(new Date(c.getValue())) }),
    col.accessor('amount', { header: 'Amount', meta: { align: 'end' }, cell: (c) => money.format(c.getValue()) }),
  ]);
</script>

<div class="wrap"><DataTable {columns} {data} /></div>

<style>
  .wrap { width: 100%; min-width: 0; --ca-datatable-font-size: var(--ca-font-size-body1); }
</style>
