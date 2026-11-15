import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Popover } from 'primeng/popover';
import { Tooltip } from 'primeng/tooltip';
import { APP_OPTIONS } from '../../core/config/app-options.config';
import { MenuItem } from '../../core/models/menu.model';
import { LanguageService } from '../../core/services/language.service';
import { LayoutService } from '../../core/services/layout.service';
import { PageMetaService } from '../../core/services/page-meta.service';
import { PermissionService } from '../../core/services/permission.service';
import { matchesRoute } from '../../core/utils/menu.utils';
import { ActivityService } from '../../media/services/activity.service';
import { VideoEngineService } from '../../media/video/video-engine.service';
import { ActivityPanelComponent } from '../activity-panel/activity-panel.component';
import { MenuComponent } from '../menu/menu.component';
import { ThemeCustomizerComponent } from '../theme-customizer/theme-customizer.component';

@Component({
  selector: 'app-header',
  imports: [
    TranslocoPipe,
    Popover,
    Tooltip,
    MenuComponent,
    ThemeCustomizerComponent,
    ActivityPanelComponent,
  ],
  templateUrl: './app-header.component.html',
  styleUrl: './app-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeaderComponent {
  readonly items = input.required<MenuItem[]>();

  protected readonly layout = inject(LayoutService);
  protected readonly language = inject(LanguageService);
  protected readonly activity = inject(ActivityService);
  private readonly videoEngine = inject(VideoEngineService);
  private readonly options = inject(APP_OPTIONS);
  private readonly router = inject(Router);
  private readonly page = inject(PageMetaService);
  private readonly permissions = inject(PermissionService);

  protected readonly showMenuInHeader = computed(
    () => this.layout.isDesktop() && this.layout.layoutMode() === 'top',
  );
  /**
   * One menu toggle per screen size: collapses/expands the sidebar on desktop
   * (side layout) and opens the drawer on tablets. Phones use the bottom bar's
   * "More" instead, so the button is hidden there.
   */
  protected readonly showMenuButton = computed(() =>
    this.layout.isDesktop() ? this.layout.layoutMode() === 'side' : !this.layout.isMobile(),
  );
  protected readonly menuButtonLabel = computed(() => {
    if (!this.layout.isDesktop()) {
      return 'header.toggleMenu';
    }
    return this.layout.sidebarCollapsed() ? 'sidebar.expand' : 'sidebar.collapse';
  });
  protected readonly menuButtonExpanded = computed(() =>
    this.layout.isDesktop() ? !this.layout.sidebarCollapsed() : this.layout.mobileMenuOpen(),
  );
  protected readonly settingsActive = computed(() => matchesRoute('/settings', this.page.url()));
  protected readonly canOpenSettings = computed(() =>
    this.permissions.can(this.options.settingsPermission),
  );
  /** Something is running: a job, or the video engine download. */
  protected readonly busy = computed(
    () => this.activity.processing() > 0 || this.videoEngine.state() === 'loading',
  );

  /** Palette button and popover: local development only. */
  protected readonly themeCustomizer = this.options.themeCustomizer;

  // Open state of each popup, so its trigger shows the same band as an open menu.
  protected readonly activityOpen = signal(false);
  protected readonly themeOpen = signal(false);

  protected readonly popoverStyle = computed(() => ({
    width: this.layout.isMobile() ? 'calc(100vw - 1rem)' : '20rem',
  }));

  protected onMenuButton(): void {
    if (this.layout.isDesktop()) {
      this.layout.toggleSidebar();
    } else {
      this.layout.openMobileMenu();
    }
  }

  protected openSettings(): void {
    void this.router.navigateByUrl('/settings');
  }
}
