import { Injectable, Signal, effect, inject, signal } from '@angular/core';
import { APP_OPTIONS } from '../config/app-options.config';
import { LayoutMode } from '../models/layout.model';
import { readStorage, writeStorage } from '../utils/storage.utils';

export const LAYOUT_STORAGE_KEY = 'app.layout';

interface StoredLayout {
  layoutMode: LayoutMode;
  sidebarCollapsed: boolean;
  detailOpen: boolean;
}

function mediaQuerySignal(query: string, fallback: boolean): Signal<boolean> {
  const mql =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query)
      : null;
  const state = signal(mql?.matches ?? fallback);
  mql?.addEventListener('change', (event) => state.set(event.matches));
  return state.asReadonly();
}

/** Shell state shared by the header, sidebar, drawer and pages. Persisted in localStorage. */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  private readonly options = inject(APP_OPTIONS);
  private readonly stored = readStorage<StoredLayout>(LAYOUT_STORAGE_KEY);

  // The layout switch lives in the theme customizer; without it (production)
  // everyone gets the default layout, whatever was saved before.
  readonly layoutMode = signal<LayoutMode>(
    this.options.themeCustomizer &&
      (this.stored.layoutMode === 'top' || this.stored.layoutMode === 'side')
      ? this.stored.layoutMode
      : this.options.defaultLayoutMode,
  );
  readonly sidebarCollapsed = signal(this.stored.sidebarCollapsed === true);
  readonly detailOpen = signal(this.stored.detailOpen !== false);
  readonly mobileMenuOpen = signal(false);

  /** `lg` and up: full layout with the menu in the header or sidebar. */
  readonly isDesktop = mediaQuerySignal('(min-width: 1024px)', true);
  /** Below `md`: bottom bar navigation. */
  readonly isMobile = mediaQuerySignal('(max-width: 767.98px)', false);

  constructor() {
    effect(() =>
      writeStorage(LAYOUT_STORAGE_KEY, {
        layoutMode: this.layoutMode(),
        sidebarCollapsed: this.sidebarCollapsed(),
        detailOpen: this.detailOpen(),
      } satisfies StoredLayout),
    );
  }

  setLayoutMode(mode: LayoutMode): void {
    this.layoutMode.set(mode);
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  toggleDetail(): void {
    this.detailOpen.update((open) => !open);
  }

  openMobileMenu(): void {
    this.mobileMenuOpen.set(true);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }
}
