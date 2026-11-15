import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Page toolbar card from the layout reference: projected [left] content and
 * [actions] on the right. (The reference's period/filter/refresh controls are
 * not needed by Compressify.)
 */
@Component({
  selector: 'app-page-toolbar',
  templateUrl: './page-toolbar.component.html',
  styleUrl: './page-toolbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageToolbarComponent {}
