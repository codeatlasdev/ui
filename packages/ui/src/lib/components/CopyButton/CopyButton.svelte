<script lang="ts">
  import { Copy, Check } from '@lucide/svelte';
  import Button from '../Button/Button.svelte';
  import IconButton from '../Button/IconButton.svelte';
  import { useCopy } from './copy.svelte.js';
  import type { HTMLAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'onclick' | 'oncopy' | 'aria-label'> {
    value: string;
    /** Visible label. Pass `''` for an icon-only button. */
    label?: string;
    size?: 'sm' | 'md' | 'lg';
    variant?: 'filled' | 'glass' | 'outlined' | 'ghost';
    /** `'neutral'` draws `outlined` and `ghost` without brand colour, like `Button`: for a copy action beside a brand primary action. */
    tone?: 'brand' | 'neutral';
    /** Success toast message shown after copying. Omit for no toast. */
    toast?: string;
    /** Accessible name of the icon-only button (`label=""`). Give each row its own ("Copy client_id of Acme"). Defaults to the localized `Copy`. Ignored when `label` is visible, so the name keeps containing the visible text. */
    'aria-label'?: string;
    class?: string;
    oncopy?: (value: string) => void;
  }

  let {
    value,
    label,
    size = 'md',
    variant = 'ghost',
    tone = 'brand',
    toast: toastMessage,
    'aria-label': ariaLabel,
    class: className = '',
    oncopy,
    ...rest
  }: Props = $props();

  const action = useCopy(() => ({ value, toast: toastMessage, oncopy }));
  const iconSize = $derived(size === 'sm' ? 14 : 16);
  const iconVariant = $derived(variant === 'ghost' ? 'text' : variant === 'outlined' ? 'glass' : variant);
</script>

{#snippet icon()}
  {#if action.copied}
    <Check size={iconSize} stroke-width={2} />
  {:else}
    <Copy size={iconSize} stroke-width={2} />
  {/if}
{/snippet}

{#if label !== ''}
  <Button {...rest} {variant} {tone} {size} class="ca-copy {className}" onclick={action.copy} leading={icon}>
    {label ?? action.label}
  </Button>
{:else}
  <IconButton {...rest} variant={iconVariant} {tone} {size} class="ca-copy {className}" aria-label={ariaLabel ?? action.label} onclick={action.copy}>
    {@render icon()}
  </IconButton>
{/if}
