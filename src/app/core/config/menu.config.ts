import { InjectionToken } from '@angular/core';
import { MenuConfig, MenuItem } from '../models/menu.model';

export const MAIN_MENU: MenuItem[] = [
  { id: 'dashboard', label: 'menu.dashboard', icon: 'pi pi-home', route: '/dashboard' },
  {
    id: 'image',
    label: 'menu.image',
    icon: 'pi pi-image',
    group: 'menu.groupTools',
    children: [
      {
        id: 'image-compress',
        label: 'menu.imageCompressor',
        icon: 'pi pi-arrow-down-left-and-arrow-up-right-to-center',
        route: '/image/compress',
      },
      {
        id: 'image-convert',
        label: 'menu.imageConverter',
        icon: 'pi pi-sync',
        route: '/image/convert',
      },
      {
        id: 'image-resize',
        label: 'menu.imageResizer',
        icon: 'pi pi-expand',
        route: '/image/resize',
      },
    ],
  },
  {
    id: 'video',
    label: 'menu.video',
    icon: 'pi pi-video',
    group: 'menu.groupTools',
    children: [
      {
        id: 'video-compress',
        label: 'menu.videoCompressor',
        icon: 'pi pi-arrow-down-left-and-arrow-up-right-to-center',
        route: '/video/compress',
      },
      {
        id: 'video-convert',
        label: 'menu.videoConverter',
        icon: 'pi pi-sync',
        route: '/video/convert',
      },
    ],
  },
  {
    id: 'batch',
    label: 'menu.batch',
    icon: 'pi pi-objects-column',
    route: '/batch',
    group: 'menu.groupTools',
  },
];

export const SETTINGS_MENU: MenuItem[] = [
  {
    id: 'settings-general',
    label: 'settings.general',
    icon: 'pi pi-sliders-h',
    route: '/settings/general',
  },
  { id: 'settings-about', label: 'settings.about', icon: 'pi pi-shield', route: '/settings/about' },
];

/** Override with `{ provide: MENU_CONFIG, useValue: {...} }` to change the menus. */
export const MENU_CONFIG = new InjectionToken<MenuConfig>('MENU_CONFIG', {
  providedIn: 'root',
  factory: () => ({ main: MAIN_MENU, settings: SETTINGS_MENU }),
});
