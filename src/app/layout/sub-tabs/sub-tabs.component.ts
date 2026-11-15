import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { PageMetaService } from '../../core/services/page-meta.service';

/** Sub-tab bar from the route's `data.tabs`. Renders nothing when the page has no tabs. */
@Component({
  selector: 'app-sub-tabs',
  imports: [RouterLink, RouterLinkActive, TranslocoPipe],
  templateUrl: './sub-tabs.component.html',
  styleUrl: './sub-tabs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubTabsComponent {
  private readonly page = inject(PageMetaService);
  protected readonly tabs = computed(() => this.page.meta().tabs ?? []);
}
