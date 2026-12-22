<script lang="ts">
  import FormatHarness from './use-format-reader.test.svelte';
  import I18nProvider from './I18nProvider.svelte';

  let { locale }: { locale: string } = $props();
</script>

<I18nProvider {locale}><FormatHarness /></I18nProvider>
