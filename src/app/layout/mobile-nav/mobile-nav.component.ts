import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Drawer } from 'primeng/drawer';
import { APP_OPTIONS } from '../../core/config/app-options.config';
import { MenuItem } from '../../core/models/menu.model';
import { LayoutService } from '../../core/services/layout.service';
import { PageMetaService } from '../../core/services/page-meta.service';
import { isMenuItemActive, primaryRoute } from '../../core/utils/menu.utils';
import { MenuComponent } from '../menu/menu.component';

interface BottomBarItem {
  item: MenuItem;
  route: string;
  active: boolean;
}

/**
 * Below `lg`: the main menu opens in a drawer.
 * Below `md`: a bottom bar shows the first few items plus "More" (opens the drawer).
 */
@Component({
  selector: 'app-mobile-nav',
  imports: [RouterLink, TranslocoPipe, Drawer, MenuComponent],
  templateUrl: './mobile-nav.component.html',
  styleUrl: './mobile-nav.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MobileNavComponent {
  readonly items = input.required<MenuItem[]>();

  protected readonly layout = inject(LayoutService);
  protected readonly drawerOpen = this.layout.mobileMenuOpen;
  protected readonly appName = inject(APP_OPTIONS).appName;
  private readonly count = inject(APP_OPTIONS).bottomBarItemCount;
  private readonly url = inject(PageMetaService).url;

  protected readonly bottomItems = computed<BottomBarItem[]>(() =>
    this.items()
      .slice(0, this.count)
      .flatMap((item) => {
        const route = primaryRoute(item);
        return route ? [{ item, route, active: isMenuItemActive(item, this.url()) }] : [];
      }),
  );

  constructor() {
    // Close the drawer after navigating, and when the screen grows to desktop.
    effect(() => {
      this.url();
      this.layout.isDesktop();
      this.layout.closeMobileMenu();
    });
  }

  /** A link closes the drawer, also the current page (which does not navigate). */
  protected onDrawerClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a')) {
      this.layout.closeMobileMenu();
    }
  }
}
