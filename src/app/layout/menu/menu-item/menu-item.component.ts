import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Tooltip } from 'primeng/tooltip';
import { MenuItem, MenuOrientation } from '../../../core/models/menu.model';
import { PageMetaService } from '../../../core/services/page-meta.service';
import { isMenuItemActive } from '../../../core/utils/menu.utils';

let nextSubmenuId = 0;

/**
 * One menu entry. Leaves render a router link; parents render a disclosure
 * button with their children (recursively). Children open as a dropdown in the
 * header or a collapsed sidebar, and as an inline accordion in the full sidebar.
 */
@Component({
  selector: 'app-menu-item',
  imports: [RouterLink, TranslocoPipe, Tooltip],
  templateUrl: './menu-item.component.html',
  styleUrl: './menu-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-horizontal]': "orientation() === 'horizontal'",
    '[class.is-vertical]': "orientation() === 'vertical'",
    '[class.is-collapsed]': 'collapsed()',
    '[class.is-indented]': 'indent()',
    '[class.is-header-item]': 'inHeader()',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'onDocumentEscape()',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class MenuItemComponent {
  readonly item = input.required<MenuItem>();
  readonly orientation = input<MenuOrientation>('horizontal');
  readonly collapsed = input(false);
  readonly depth = input(0);
  /** Indents the entry (children shown inline in the sidebar accordion). */
  readonly indent = input(false);
  /** Shows the item's icon. The header bar shows labels only. */
  readonly showIcon = input(true);
  /** Entry inside the header's dropdown: header colours instead of surface colours. */
  readonly inHeader = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly url = inject(PageMetaService).url;
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');

  protected readonly submenuId = `app-submenu-${nextSubmenuId++}`;
  protected readonly open = signal(false);
  protected readonly active = computed(() => isMenuItemActive(this.item(), this.url()));
  protected readonly hasChildren = computed(() => (this.item().children?.length ?? 0) > 0);
  /** Dropdown (floating) rather than inline accordion. */
  protected readonly floating = computed(
    () => this.orientation() === 'horizontal' || this.collapsed(),
  );

  constructor() {
    // After navigation: close dropdowns, and expand the active branch in the sidebar.
    effect(() => {
      const url = this.url();
      if (this.floating()) {
        this.open.set(false);
      } else if (isMenuItemActive(this.item(), url)) {
        this.open.set(true);
      }
    });
  }

  protected toggle(): void {
    this.open.update((open) => !open);
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (!this.floating()) {
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.openAndFocus('first');
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.openAndFocus('last');
        break;
      case 'Escape':
        this.close(true);
        break;
    }
  }

  protected onSubmenuKeydown(event: KeyboardEvent): void {
    const links = this.submenuLinks();
    const index = links.indexOf(document.activeElement as HTMLElement);
    const focusAt = (i: number) => links[(i + links.length) % links.length]?.focus();
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusAt(index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusAt(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusAt(0);
        break;
      case 'End':
        event.preventDefault();
        focusAt(links.length - 1);
        break;
      case 'Escape':
        if (this.floating()) {
          event.stopPropagation();
          this.close(true);
        }
        break;
    }
  }

  /**
   * Choosing an entry closes the dropdown, also when it is the current page:
   * the router does not navigate then, so the close-on-navigation effect
   * would not run and the dropdown would stay open.
   */
  protected onSubmenuClick(event: MouseEvent): void {
    const link = (event.target as HTMLElement).closest('a.menu-link');
    if (link && this.floating()) {
      this.close(false);
    }
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.floating() && this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.close(false);
    }
  }

  /** Escape closes an open dropdown even when it was opened with the mouse. */
  protected onDocumentEscape(): void {
    if (this.floating() && this.open()) {
      this.close(this.host.nativeElement.contains(document.activeElement));
    }
  }

  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (this.floating() && this.open() && next && !this.host.nativeElement.contains(next)) {
      this.close(false);
    }
  }

  private openAndFocus(position: 'first' | 'last'): void {
    this.open.set(true);
    afterNextRender(
      () => {
        const links = this.submenuLinks();
        links[position === 'first' ? 0 : links.length - 1]?.focus();
      },
      { injector: this.injector },
    );
  }

  private close(restoreFocus: boolean): void {
    this.open.set(false);
    if (restoreFocus) {
      this.trigger()?.nativeElement.focus();
    }
  }

  private submenuLinks(): HTMLElement[] {
    return Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>(`#${this.submenuId} .menu-link`),
    );
  }
}
