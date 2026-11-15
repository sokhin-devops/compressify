import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { MenuItem } from '../../core/models/menu.model';
import { LayoutService } from '../../core/services/layout.service';
import { MenuComponent } from '../menu/menu.component';

/**
 * The main menu as a collapsible left sidebar (layoutMode = 'side', lg and up).
 * The header's menu button is the single collapse/expand toggle.
 */
@Component({
  selector: 'app-sidebar',
  imports: [TranslocoPipe, MenuComponent],
  templateUrl: './app-sidebar.component.html',
  styleUrl: './app-sidebar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { id: 'app-sidebar', '[class.is-collapsed]': 'layout.sidebarCollapsed()' },
})
export class AppSidebarComponent {
  readonly items = input.required<MenuItem[]>();
  protected readonly layout = inject(LayoutService);
}
