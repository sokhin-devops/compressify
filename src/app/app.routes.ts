import { Routes } from '@angular/router';
import { PageMeta } from './core/models/page-meta.model';
import { SETTINGS_ROUTES } from './features/settings/settings.routes';

/**
 * Every page declares its chrome (title, breadcrumb) in `data`; the shell
 * renders it. Tools are switched from the main menu, so there are no sub-tabs. Every page is lazy-loaded, and the video pages only pull in
 * FFmpeg when the first video job starts.
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard.component'),
    data: { title: 'menu.dashboard', breadcrumb: [{ label: 'menu.dashboard' }] } satisfies PageMeta,
  },
  {
    path: 'image',
    data: { title: 'menu.image', breadcrumb: [{ label: 'menu.image' }] } satisfies PageMeta,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'compress' },
      {
        path: 'compress',
        loadComponent: () => import('./features/image-compressor/image-compressor.component'),
        data: {
          title: 'menu.imageCompressor',
          breadcrumb: [{ label: 'menu.imageCompressor' }],
        } satisfies PageMeta,
      },
      {
        path: 'convert',
        loadComponent: () => import('./features/image-converter/image-converter.component'),
        data: {
          title: 'menu.imageConverter',
          breadcrumb: [{ label: 'menu.imageConverter' }],
        } satisfies PageMeta,
      },
      {
        path: 'resize',
        loadComponent: () => import('./features/image-resizer/image-resizer.component'),
        data: {
          title: 'menu.imageResizer',
          breadcrumb: [{ label: 'menu.imageResizer' }],
        } satisfies PageMeta,
      },
    ],
  },
  {
    path: 'video',
    data: { title: 'menu.video', breadcrumb: [{ label: 'menu.video' }] } satisfies PageMeta,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'compress' },
      {
        path: 'compress',
        loadComponent: () => import('./features/video-compressor/video-compressor.component'),
        data: {
          title: 'menu.videoCompressor',
          breadcrumb: [{ label: 'menu.videoCompressor' }],
        } satisfies PageMeta,
      },
      {
        path: 'convert',
        loadComponent: () => import('./features/video-converter/video-converter.component'),
        data: {
          title: 'menu.videoConverter',
          breadcrumb: [{ label: 'menu.videoConverter' }],
        } satisfies PageMeta,
      },
    ],
  },
  {
    path: 'batch',
    loadComponent: () => import('./features/batch/batch.component'),
    data: { title: 'menu.batch', breadcrumb: [{ label: 'menu.batch' }] } satisfies PageMeta,
  },
  ...SETTINGS_ROUTES,
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found.component'),
    data: { title: 'notFound.title', breadcrumb: [{ label: 'notFound.title' }] } satisfies PageMeta,
  },
];
