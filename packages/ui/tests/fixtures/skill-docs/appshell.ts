// Generated from references/appshell.md by scripts/appshell-doc-fixture.ts; do not edit.
import type { NavModule } from '../../../src/lib/components/AppShell/types';


const MODULES: NavModule[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    basePath: '/painel',
    items: [], // no sub-nav
  },
  {
    id: 'users',
    label: 'Users',
    icon: Users,
    basePath: '/painel/users',
    pathPrefixes: ['/painel/invites'], // extra URLs that also activate this module
    items: [
      { id: 'all-users', label: 'All users', icon: Users, path: '/painel/users' },
      {
        label: 'Access', // NavSection: label and collapsible are optional
        collapsible: true,
        items: [{ id: 'roles', label: 'Roles', icon: Shield, path: '/painel/users/roles' }],
      },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    basePath: '/painel/settings',
    items: [],
  },
];

declare const LayoutDashboard: NavModule['icon'], Users: NavModule['icon'], Shield: NavModule['icon'], Settings: NavModule['icon'];
export {};
