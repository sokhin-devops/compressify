import { Routes } from '@angular/router';
import { PageMeta } from '../../core/models/page-meta.model';

/**
 * /settings opens the settings layout with its left menu; '' redirects to the
 * first item, and every item has its own URL so refresh and deep links work.
 * Theme and language live in the header (theme: local development only).
 */
export const SETTINGS_ROUTES: Routes = [
  {
    path: 'settings',
    loadComponent: () => import('./settings-page.component'),
    data: { title: 'settings.title', breadcrumb: [{ label: 'settings.title' }] } satisfies PageMeta,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'general' },
      {
        path: 'general',
        loadComponent: () => import('./general-settings.component'),
        data: {
          title: 'settings.general',
          breadcrumb: [{ label: 'settings.general' }],
        } satisfies PageMeta,
      },
      {
        path: 'about',
        loadComponent: () => import('./about-settings.component'),
        data: {
          title: 'settings.about',
          breadcrumb: [{ label: 'settings.about' }],
        } satisfies PageMeta,
      },
      // Unknown or removed pages (e.g. the former /settings/appearance) open General.
      { path: '**', redirectTo: 'general' },
    ],
  },
];
