<script lang="ts">
  import { CalendarDate } from '@internationalized/date';
  import I18nProvider from '../../i18n/I18nProvider.svelte';
  import DateField from './DateField.svelte';

  let { locale }: { locale: string } = $props();
</script>

<I18nProvider {locale}><DateField label="D" value={new CalendarDate(2026, 3, 10)} /></I18nProvider>
