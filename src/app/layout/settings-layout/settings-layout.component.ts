import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Select } from 'primeng/select';
import { MenuItem } from '../../core/models/menu.model';
import { MenuService } from '../../core/services/menu.service';
import { PageMetaService } from '../../core/services/page-meta.service';
import { matchesRoute } from '../../core/utils/menu.utils';

/**
 * Settings page frame: a left menu (from SETTINGS_MENU by default) with a
 * [footerAction] slot pinned to its bottom, and a router-outlet for the
 * child pages. Below `md` the menu becomes a dropdown above the content.
 */
@Component({
  selector: 'app-settings-layout',
  imports: [FormsModule, RouterLink, RouterLinkActive, RouterOutlet, TranslocoPipe, Select],
  templateUrl: './settings-layout.component.html',
  styleUrl: './settings-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsLayoutComponent {
  /** Defaults to MENU_CONFIG.settings (filtered by permission). */
  readonly menu = input<MenuItem[]>();

  private readonly router = inject(Router);
  private readonly menuService = inject(MenuService);
  private readonly url = inject(PageMetaService).url;

  protected readonly items = computed(() => this.menu() ?? this.menuService.settings());
  protected readonly activeRoute = computed(
    () => this.items().find((item) => item.route && matchesRoute(item.route, this.url()))?.route,
  );

  protected navigate(route: string | null): void {
    if (route) {
      void this.router.navigateByUrl(route);
    }
  }
}
