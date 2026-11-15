import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LayoutService } from '../../core/services/layout.service';
import { PageMetaService } from '../../core/services/page-meta.service';

/** Home icon + route breadcrumb, with the Detail toggle on the right when `data.showDetail`. */
@Component({
  selector: 'app-breadcrumb',
  imports: [RouterLink, TranslocoPipe],
  templateUrl: './breadcrumb.component.html',
  styleUrl: './breadcrumb.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BreadcrumbComponent {
  private readonly page = inject(PageMetaService);
  protected readonly layout = inject(LayoutService);

  protected readonly items = this.page.breadcrumb;
  protected readonly showDetail = computed(() => this.page.meta().showDetail === true);
}
