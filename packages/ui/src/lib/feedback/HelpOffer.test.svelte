<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '../components/Button/Button.svelte';
  import HelpOffer from './HelpOffer.svelte';
  import { createSessionGate, createStruggleDetector, type StruggleGate, type StruggleKind } from './struggle.js';

  interface Props {
    gate?: StruggleGate | boolean;
    onaccept?: (k: StruggleKind) => void;
    seen?: StruggleKind[];
  }
  let { gate = false, onaccept, seen = [] }: Props = $props();
  let signal = $state<StruggleKind | null>(null);

  onMount(() => {
    const detector = createStruggleDetector({
      gate,
      onSignal: (s) => {
        seen.push(s.kind);
        signal = s.kind;
      },
    });
    return detector.attach();
  });
</script>

<Button id="stuck">Salvar</Button>
<form id="form" onsubmit={(e) => e.preventDefault()}>
  <input name="email" required aria-label="E-mail" />
  <input name="phone" required aria-label="Telefone" />
  <button type="submit">Enviar</button>
</form>
<HelpOffer {signal} {onaccept} ondismiss={() => (signal = null)} />
