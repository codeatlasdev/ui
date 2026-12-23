<script lang="ts">
  import { Card, Flex, IconTile, Stack } from '@codeatlasdev/ui';
  import { formatCurrency, formatDate } from '@codeatlasdev/ui/utils/format';
  import { House, Smartphone, Zap } from '@lucide/svelte';
  import { SCHEDULED } from './data';

  // What keeps happening while the password is being replaced.
  const icons = { power: [Zap, 'cat-4'], rent: [House, 'cat-2'], phone: [Smartphone, 'cat-6'] } as const;
</script>

<section aria-labelledby="keeps-title">
  <Stack gap="5">
    <div>
      <h2 id="keeps-title">Still scheduled</h2>
      <p>Your card and these payments carry on while you reset your password.</p>
    </div>
    <ol>
      {#each SCHEDULED as bill (bill.id)}
        <li>
          <Card padding="sm">
            <Flex gap="3" align="center">
              <IconTile icon={icons[bill.id][0]} tone={icons[bill.id][1]} />
              <div class="tide-keeps__what">
                <span>{bill.label}</span>
                <small>{formatDate(bill.date, 'en-US', { weekday: 'short', day: 'numeric', month: 'short' })}</small>
              </div>
              <strong>{formatCurrency(bill.amount)}</strong>
            </Flex>
          </Card>
        </li>
      {/each}
    </ol>
  </Stack>
</section>

<style>
  h2 { margin: 0 0 var(--ca-space-2); font-family: var(--ca-font-display); font-size: var(--ca-font-size-h2); line-height: var(--ca-line-height-tight); letter-spacing: var(--ca-heading-tracking); color: var(--ca-text-primary); }
  p { margin: 0; color: var(--ca-text-secondary); }
  ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--ca-space-2); }
  .tide-keeps__what { flex: 1; min-width: 0; display: flex; flex-direction: column; color: var(--ca-text-primary); }
  small { color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
  strong { color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
</style>
