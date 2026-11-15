import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/**
 * Before/after image comparison. The original is on the left of the handle,
 * the result on the right. A transparent range input covers the image, so the
 * handle follows the pointer and the arrow keys (accessible by default).
 */
@Component({
  selector: 'app-compare-slider',
  template: `
    <div
      class="compare"
      [style.aspect-ratio]="aspectRatio()"
      [style.--compare-position]="position() + '%'"
    >
      <img class="compare-image" [src]="before()" [alt]="beforeLabel()" draggable="false" />
      <img
        class="compare-image compare-after"
        [src]="after()"
        [alt]="afterLabel()"
        draggable="false"
      />
      <span class="compare-line" aria-hidden="true">
        <span class="compare-knob"><i class="pi pi-arrows-h"></i></span>
      </span>
      <span class="compare-tag is-before" aria-hidden="true">{{ beforeLabel() }}</span>
      <span class="compare-tag is-after" aria-hidden="true">{{ afterLabel() }}</span>
      <input
        type="range"
        class="compare-range"
        min="0"
        max="100"
        step="0.5"
        [value]="position()"
        [attr.aria-label]="sliderLabel()"
        [attr.aria-valuetext]="position() + '%'"
        (input)="position.set(+$any($event.target).value)"
      />
    </div>
  `,
  styleUrl: './compare-slider.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompareSliderComponent {
  readonly before = input.required<string>();
  readonly after = input.required<string>();
  /** Already translated. */
  readonly beforeLabel = input.required<string>();
  readonly afterLabel = input.required<string>();
  readonly sliderLabel = input.required<string>();
  readonly width = input<number>();
  readonly height = input<number>();

  protected readonly position = signal(50);
  protected readonly aspectRatio = computed(() => {
    const w = this.width();
    const h = this.height();
    return w && h ? `${w} / ${h}` : '4 / 3';
  });
}
