import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Toast } from 'primeng/toast';
import { LayoutService } from '../../core/services/layout.service';
import { MenuService } from '../../core/services/menu.service';
import { PageMetaService } from '../../core/services/page-meta.service';
import { ConfirmDeleteComponent } from '../../shared/ui/confirm-delete/confirm-delete.component';
import { AppHeaderComponent } from '../app-header/app-header.component';
import { AppSidebarComponent } from '../app-sidebar/app-sidebar.component';
import { BreadcrumbComponent } from '../breadcrumb/breadcrumb.component';
import { MobileNavComponent } from '../mobile-nav/mobile-nav.component';
import { SubTabsComponent } from '../sub-tabs/sub-tabs.component';

/**
 * Root layout: header + (sidebar) + sub-tabs + breadcrumb + router-outlet.
 * Everything is driven by MENU_CONFIG, LayoutService and route `data` (PageMeta).
 * Slots: [logo], [headerActions].
 */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    TranslocoPipe,
    Toast,
    ConfirmDeleteComponent,
    AppHeaderComponent,
    AppSidebarComponent,
    BreadcrumbComponent,
    MobileNavComponent,
    SubTabsComponent,
  ],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-fullscreen]': 'fullscreen()',
    '[class.has-bottom-bar]': '!fullscreen() && layout.isMobile()',
  },
})
export class AppShellComponent {
  protected readonly layout = inject(LayoutService);
  protected readonly menu = inject(MenuService);
  protected readonly page = inject(PageMetaService);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  protected readonly fullscreen = computed(() => this.page.meta().fullscreen === true);
  protected readonly showSidebar = computed(
    () => !this.fullscreen() && this.layout.layoutMode() === 'side' && this.layout.isDesktop(),
  );

  protected skipToContent(): void {
    this.main().nativeElement.focus();
  }
}
