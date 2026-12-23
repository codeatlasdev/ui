<script lang="ts" module>
  export type Page =
    | 'dashboard' | 'users' | 'users-new' | 'products' | 'reports' | 'activity' | 'settings' | 'billing' | 'profile';
</script>

<script lang="ts">
  // The screens of Torra's back office, the same in the app starter and behind the admin's sign-in.
  import Products from '../app/Products.svelte';
  import Activity from './ActivityScreen.svelte';
  import Billing from './BillingScreen.svelte';
  import Dashboard from './DashboardScreen.svelte';
  import NewCafe from './NewUserScreen.svelte';
  import Profile from './ProfileScreen.svelte';
  import Reports from './ReportsScreen.svelte';
  import Settings from './SettingsScreen.svelte';
  import Cafes from './UsersScreen.svelte';

  interface Props {
    page: Page;
    /** Route prefix, e.g. "/templates/admin". */
    base: string;
    user: { name: string; email: string; role: string };
    /** Only the app template has the coffees page. */
    products?: boolean;
  }
  let { page, base, user, products = false }: Props = $props();
</script>

{#if page === 'dashboard'}<Dashboard {base} {user} {products} />
{:else if page === 'users'}<Cafes {base} />
{:else if page === 'users-new'}<NewCafe {base} />
{:else if page === 'products'}<Products />
{:else if page === 'reports'}<Reports />
{:else if page === 'activity'}<Activity />
{:else if page === 'settings'}<Settings />
{:else if page === 'billing'}<Billing />
{:else if page === 'profile'}<Profile {user} />
{/if}
