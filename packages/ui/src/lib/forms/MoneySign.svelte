<script lang="ts">
  /** `MoneyInput`'s sign button (internal), for keypads without a minus key. */
  import '../components/field-button.css';
  import './money-input.css';
  import { forms } from '../i18n/groups/forms.js';
  import { useMessages } from '../i18n/state.svelte.js';

  interface Props {
    pressed:   boolean;
    disabled?: boolean;
    onclick:   () => void;
  }

  let { pressed, disabled, onclick }: Props = $props();

  const t = useMessages(forms);
</script>

<button
  type="button"
  class="ca-money__sign ca-x-field-button"
  aria-label={t().forms.moneyNegative}
  aria-pressed={pressed}
  {disabled}
  {onclick}
><span aria-hidden="true">±</span></button>
