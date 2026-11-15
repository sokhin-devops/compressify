import { Injectable, signal } from '@angular/core';

/**
 * Minimal permission source for the layout. Replace `granted` with your auth
 * data (for example from a token or an API call). '*' grants everything.
 */
@Injectable({ providedIn: 'root' })
export class PermissionService {
  readonly granted = signal<ReadonlySet<string>>(new Set(['*']));

  can(permission?: string): boolean {
    if (!permission) {
      return true;
    }
    const granted = this.granted();
    return granted.has('*') || granted.has(permission);
  }
}
