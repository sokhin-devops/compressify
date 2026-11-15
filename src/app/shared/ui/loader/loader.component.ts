import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The app's loading indicator: the logo in a circle with a spinning ring in the
 * primary colour. The same design as the start-up screen in index.html.
 * Used by app-data-table while it loads; use it anywhere else data is loading.
 */
@Component({
  selector: 'app-loader',
  templateUrl: './loader.component.html',
  styleUrl: './loader.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'status',
    '[class.is-sm]': "size() === 'sm'",
  },
})
export class LoaderComponent {
  /** 'md' (4rem) for pages and tables, 'sm' (2.5rem) for cards and panels. */
  readonly size = input<'sm' | 'md'>('md');
  /** Read by screen readers (already translated). */
  readonly label = input.required<string>();
}
