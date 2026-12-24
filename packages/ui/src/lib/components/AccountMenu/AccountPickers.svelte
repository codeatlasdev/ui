<script lang="ts">
  import { CircleCheck, CircleMinus, Clock, Monitor, Moon, Rows3, Rows4, Sun } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { accountMenu } from '../../i18n/groups/accountMenu.js';
  import { viewTransition } from '../../motion/view-transition.js';
  import { colorScheme, type ColorScheme } from '../../stores/color-scheme.svelte.js';
  import { density as spacing, type DensityPreference } from '../../stores/density.svelte.js';
  import { flushSync } from 'svelte';
  import SegmentedControl from '../ToggleGroup/SegmentedControl.svelte';
  import type { AccountPresence } from './types.js';
  const t = useMessages(accountMenu);

  /** The panel's radio groups: presence where it is used, or theme and density. */
  let { presence = $bindable(), theme = false, density = false }: {
    presence?: AccountPresence;
    theme?: boolean;
    density?: boolean;
  } = $props();

  // Each presence has its own shape and word: never colour alone.
  const states = $derived([
    { value: 'online' as const, label: t().accountMenu.online, icon: CircleCheck },
    { value: 'away' as const, label: t().accountMenu.away, icon: Clock },
    { value: 'busy' as const, label: t().accountMenu.busy, icon: CircleMinus },
  ]);
  const schemes = $derived([
    { value: 'light' as const, label: t().accountMenu.light, icon: Sun },
    { value: 'dark' as const, label: t().accountMenu.dark, icon: Moon },
    { value: 'system' as const, label: t().accountMenu.system, icon: Monitor },
  ]);
  const sizes = $derived([
    { value: 'comfortable' as const, label: t().accountMenu.comfortable, icon: Rows3 },
    { value: 'compact' as const, label: t().accountMenu.compact, icon: Rows4 },
  ]);
  const paint = (scheme: ColorScheme) => void viewTransition(() => flushSync(() => colorScheme.setPreference(scheme)));
</script>

{#if presence !== undefined}
  <div class="ca-account-menu__picker">
    <SegmentedControl fullWidth size="sm" items={states} value={presence} aria-label={t().accountMenu.status} onchange={(v) => (presence = v)} />
  </div>
{/if}
{#if theme}
  <div class="ca-account-menu__picker ca-account-menu__theme">
    <span class="ca-account-menu__picker-title ca-account-menu__theme-title" aria-hidden="true">{t().accountMenu.theme}</span>
    <SegmentedControl fullWidth size="sm" items={schemes} value={colorScheme.preference} aria-label={t().accountMenu.theme} onchange={paint} />
  </div>
{/if}
{#if density}
  <div class="ca-account-menu__picker">
    <span class="ca-account-menu__picker-title" aria-hidden="true">{t().accountMenu.density}</span>
    <SegmentedControl fullWidth size="sm" items={sizes} value={spacing.preference} aria-label={t().accountMenu.density} onchange={(v: DensityPreference) => spacing.setPreference(v)} />
  </div>
{/if}
