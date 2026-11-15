import { Injectable, computed, inject } from '@angular/core';
import { MENU_CONFIG } from '../config/menu.config';
import { filterMenu } from '../utils/menu.utils';
import { PermissionService } from './permission.service';

/** Menus from MENU_CONFIG, filtered by visibility and permissions. */
@Injectable({ providedIn: 'root' })
export class MenuService {
  private readonly config = inject(MENU_CONFIG);
  private readonly permissions = inject(PermissionService);

  readonly main = computed(() => filterMenu(this.config.main, (p) => this.permissions.can(p)));
  readonly settings = computed(() =>
    filterMenu(this.config.settings, (p) => this.permissions.can(p)),
  );
}
