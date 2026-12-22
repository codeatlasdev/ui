# Page templates

Four page-level components cover every screen type. Pick one; don't build from scratch. `get_recipe` (MCP) has each one as a whole page with its copy and its data: start from that, and use this file for the props.

All four take `icon` and `tone`: the module's icon and its colour, the same as on its `NavModule`. The colours come from one file, `src/lib/tones.ts` ([build-screen](../playbooks/build-screen.md) step 4).

## Which one to use

| Template | Use for |
|---|---|
| `AppList` | Any list, CRUD table, index page |
| `AppForm` | Create / edit forms |
| `AppSettings` | Settings with multiple sections |
| `PageShell` | Dashboards, reports, custom content |

---

## AppList

Fullscreen list layout. Built-in search, filters, pagination, empty state.

### Props

| Prop | Type | Default |
|---|---|---|
| `title` | `string` | — |
| `description` | `string` | auto (row count); better: what waits ("8 users, 1 to approve") |
| `icon`, `tone` | icon, `cat-1` to `cat-8` | — |
| `data` | `T[]` | — |
| `searchKeys` | `(keyof T)[]` | every string and number field |
| `perPage` | `number` | `20` |
| `idKey` | `keyof T` | `'id'` |
| `maxWidth` | `string` | — |

### Snippets

| Snippet | Args | Use for |
|---|---|---|
| `children` | `ListCtx<T>` (data mode) | table / grid body |
| `actions` | — | top-right CTA |
| `filters` | `ListCtx<T>` | filter controls after search |
| `empty` | `ListCtx<T>` | custom empty state |
| `toolbar` | — | manual mode only |
| `footer` | — | manual mode only |

### ListCtx<T> fields
`rows`, `filtered`, `search`, `page`, `pageInfo`, `count`, `selected`, `filters`, `setFilter`, `clearFilters`, `hasFilters`

### Data-driven mode (recommended)

```svelte
<script>
  import { AppList, Badge, Button, EmptyResults, FilterGroup, Flex, IconButton, SimpleTable, StatusChip, TableRow, UserCell, formatDate } from '@codeatlasdev/ui';
  import { Pencil, Plus, Trash2, Users } from '@lucide/svelte';
  import { tone } from '#lib/tones.ts'; // catTones(['users', 'admin', 'member'])

  const users = [...]; // full dataset
  const roles = { admin: 'Admin', member: 'Member' };
  const roleOpts = [
    { label: 'Admin', value: 'admin' },
    { label: 'Member', value: 'member' },
  ];
</script>

<AppList title="Users" icon={Users} tone={tone.users} description="8 users, 1 to approve" data={users} searchKeys={['name', 'email']}>
  {#snippet actions()}
    <Button variant="filled" href="/users/new">{#snippet leading()}<Plus size={16} />{/snippet}New user</Button>
  {/snippet}

  {#snippet filters(list)}
    <FilterGroup
      options={roleOpts}
      value={list.filters['role'] ?? 'all'}
      onchange={v => list.setFilter('role', v)}
    />
  {/snippet}

  {#snippet empty(list)}<EmptyResults title="Nobody here" onclear={() => { list.search = ''; list.clearFilters(); }} />{/snippet}

  {#snippet children(list)}
    <SimpleTable responsive="cards">
      <thead>
        <tr>
          <th>Name</th><th>Role</th><th>Status</th><th class="num">Last seen</th><th></th>
        </tr>
      </thead>
      <tbody>
        {#each list.rows as user (user.id)}
          <TableRow href="/users/{user.id}">
            <td class="primary">
              <UserCell name={user.name} email={user.email} href="/users/{user.id}" />
            </td>
            <td><Badge tone={tone[user.role]} subtle>{roles[user.role]}</Badge></td>
            <td><StatusChip status={user.active ? 'success' : 'neutral'} label={user.active ? 'Active' : 'Inactive'} /></td>
            <td class="num">{formatDate(user.seen)}</td>
            <td>
              <Flex gap="1" class="ca-row-actions">
                <IconButton variant="ghost" size="sm" aria-label="Edit {user.name}" href="/users/{user.id}/edit"><Pencil size={16} /></IconButton>
                <IconButton variant="ghost" size="sm" aria-label="Remove {user.name}" onclick={() => remove(user.id)}><Trash2 size={16} /></IconButton>
              </Flex>
            </td>
          </TableRow>
        {/each}
      </tbody>
    </SimpleTable>
  {/snippet}
</AppList>
```

### Manual mode (server-side data)

```svelte
<AppList title="Users" description="{total} users">
  {#snippet toolbar()}
    <TextField placeholder="Search…" bind:value={search} class="ca-search-field" />
    <Select bind:value={roleFilter} options={roleOpts} />
    <span class="ca-toolbar-spacer" />
    <Button variant="outlined" size="sm" onclick={clearFilters}>Clear</Button>
  {/snippet}

  <SimpleTable>…</SimpleTable>

  {#snippet footer()}
    <span class="ca-page-info">{pageStart}–{pageEnd} of {total}</span>
    <Pagination count={total} perPage={20} bind:page />
  {/snippet}
</AppList>
```

---

## AppForm

Page-level form: sticky header with back button, scrollable body, sticky footer.

### Props

| Prop | Type | Notes |
|---|---|---|
| `title` | `string` | |
| `description` | `string` | |
| `backHref` | `string` | Renders back-arrow link |
| `icon`, `tone` | icon, `cat-1` to `cat-8` | |
| `aside`, `asideKind` | `Snippet`, `'preview'` | The result beside the fields, changing as they type |

### Snippets: `footer` (required, action buttons)

```svelte
<AppForm title="New user" description="They get an email with a link to join." icon={UserPlus} tone={tone.users} backHref="/users" asideKind="preview">
  <FormSection title="Account">
    <TextField label="Full name" bind:value={name} />
    <TextField label="Email" type="email" bind:value={email} />
    <Select label="Role" bind:value={role} options={roleOpts} />
  </FormSection>

  <FormSection title="Notifications" layout="list">
    <Switch label="Send welcome email" bind:checked={sendWelcome} />
  </FormSection>

  {#snippet footer()}
    <Button variant="ghost" href="/users">Cancel</Button>
    <Button variant="filled" type="submit" loading={saving}>Create user</Button>
  {/snippet}

  {#snippet aside()}
    <Card title="The invitation" gap="md"><UserCell name={name || 'New person'} {email} /></Card>
  {/snippet}
</AppForm>
```

### FormSection layouts

| `layout` | Use for |
|---|---|
| `"grid"` (default) | Text fields, selects, number fields: auto 2-col |
| `"list"` | Switches, SettingItem, Dividers: single col, flush |
| `"stack"` | Avatar + fields, composite blocks: single col |

Never wrap fields in `<Stack>` inside a `FormSection`. The `layout` prop handles spacing.

---

## AppSettings

Settings page with left-side section nav. GitHub/Vercel style.

```svelte
<script>
  const TABS = [
    { value: 'general', label: 'General', icon: Settings },
    { value: 'security', label: 'Security', icon: Shield },
    { value: 'billing', label: 'Billing', icon: CreditCard },
  ];
</script>

<AppSettings title="Settings" icon={Settings} tone={tone.settings} tabs={TABS}>
  {#snippet actions()}
    <Button variant="filled" size="sm" onclick={save}>Save changes</Button>
  {/snippet}

  {#snippet children(tab)}
    {#if tab === 'general'}
      <FormSection title="Workspace">
        <TextField label="Name" bind:value={name} />
        <Select label="Timezone" bind:value={tz} options={tzOpts} />
      </FormSection>
    {/if}

    {#if tab === 'security'}
      <FormSection title="Authentication" layout="list">
        <SettingItem label="Two-factor authentication" description="Require 2FA for all members.">
          <Switch bind:checked={mfaEnabled} />
        </SettingItem>
        <Divider />
        <SettingItem label="Single sign-on" description="SAML or OIDC provider.">
          <Switch bind:checked={ssoEnabled} />
        </SettingItem>
      </FormSection>
    {/if}
  {/snippet}
</AppSettings>
```

---

## PageShell

Dashboard layout: normal scroll, free content.

```svelte
<PageShell title="Dashboard" description="Last 7 days" icon={LayoutDashboard} tone={tone.dashboard} layout="dashboard">
  {#snippet actions()}
    <Button variant="ghost" size="sm">Export</Button>
    <Select bind:value={period} options={periodOpts} />
  {/snippet}

  <KpiGrid>
    <KpiCard title="Revenue" value="$112k" trend={18.4} hint="vs last week" icon={Wallet} iconStyle="tile" tone={tone.billing} />
    <KpiCard title="Users" value="24.8k" trend={12.1} hint="vs last week" icon={Users} iconStyle="tile" tone={tone.users} />
  </KpiGrid>

  <!-- What waits for a person today, each row a link to where it is done. -->
  <Card title="Needs you" headingLevel={2}>
    {#each todos as todo (todo.href)}
      <SettingItem label={todo.label} description={todo.description} href={todo.href}>
        {#snippet icon()}<IconTile icon={todo.icon} tone={todo.tone} size="sm" />{/snippet}
      </SettingItem>
    {/each}
  </Card>

  <Card title="Revenue vs Expenses">
    <LineChart {series} {categories} area height="260px" />
  </Card>
</PageShell>
```

`PageShell` `gap` is a number of pixels (`gap={24}`), unlike `Flex`, `Stack` and `Grid`, whose `gap` is a spacing step (`gap="4"`, see [layout.md](./layout.md)).
