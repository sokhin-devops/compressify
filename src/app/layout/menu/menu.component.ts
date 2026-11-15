import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { MenuItem, MenuOrientation } from '../../core/models/menu.model';
import { MenuGroup, groupMenu } from '../../core/utils/menu.utils';
import { MenuItemComponent } from './menu-item/menu-item.component';

/** Renders a MenuItem[] config as a horizontal bar (header) or a vertical list (sidebar/drawer). */
@Component({
  selector: 'app-menu',
  imports: [MenuItemComponent, TranslocoPipe],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-horizontal]': "orientation() === 'horizontal'",
    '[class.is-vertical]': "orientation() === 'vertical'",
    '[class.is-collapsed]': 'collapsed()',
  },
})
export class MenuComponent {
  readonly items = input.required<MenuItem[]>();
  readonly orientation = input<MenuOrientation>('horizontal');
  /** Icon-only mode for the side layout. */
  readonly collapsed = input(false);
  /** Show item icons (the header bar shows labels only). */
  readonly showIcons = input(true);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly groups = computed<MenuGroup[]>(() =>
    this.orientation() === 'vertical' && !this.collapsed()
      ? groupMenu(this.items())
      : [{ items: this.items() }],
  );

  /** Left/Right arrows move between top-level items in the horizontal bar. */
  protected onKeydown(event: KeyboardEvent): void {
    if (this.orientation() !== 'horizontal' || !['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      return;
    }
    const topLevel = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>(
        ':scope > ul > li > app-menu-item > .menu-link',
      ),
    );
    const index = topLevel.indexOf(event.target as HTMLElement);
    if (index < 0) {
      return;
    }
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    topLevel[(index + step + topLevel.length) % topLevel.length]?.focus();
  }
}
