import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/**
 * Collapsible two-column information panel. Pages project content into
 * [start] and [end]; bind `[(open)]` to LayoutService.detailOpen so the
 * Detail toggle in the breadcrumb row controls it.
 */
@Component({
  selector: 'app-detail-panel',
  imports: [TranslocoPipe],
  templateUrl: './detail-panel.component.html',
  styleUrl: './detail-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.is-open]': 'open()' },
})
export class DetailPanelComponent {
  readonly open = model(true);
  /** Must match the breadcrumb toggle's aria-controls. */
  readonly panelId = input('app-detail-panel');
}
