import { MenuItem } from '../models/menu.model';

/** Removes the query string and fragment, and any trailing slash. */
export function cleanUrl(url: string): string {
  const path = url.split(/[?#]/)[0] ?? '';
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

/** True when `url` is `route` or a child of it ('/a' matches '/a' and '/a/b', not '/ab'). */
export function matchesRoute(route: string, url: string): boolean {
  const target = cleanUrl(route);
  const current = cleanUrl(url);
  return current === target || current.startsWith(`${target === '/' ? '' : target}/`);
}

/** An item is active when its route matches, or when any child is active. */
export function isMenuItemActive(item: MenuItem, url: string): boolean {
  if (item.route && matchesRoute(item.route, url)) {
    return true;
  }
  return (item.children ?? []).some((child) => isMenuItemActive(child, url));
}

/** The chain of active items from the top level down, e.g. [MenuB, MenuB1]. */
export function findActiveTrail(items: MenuItem[], url: string): MenuItem[] {
  for (const item of items) {
    if (!isMenuItemActive(item, url)) {
      continue;
    }
    return [item, ...findActiveTrail(item.children ?? [], url)];
  }
  return [];
}

/**
 * Drops hidden items and items the user may not see.
 * A parent without a route disappears when none of its children are visible.
 */
export function filterMenu(items: MenuItem[], can: (permission: string) => boolean): MenuItem[] {
  return items.flatMap((item) => {
    if (item.hidden || (item.permission && !can(item.permission))) {
      return [];
    }
    if (!item.children) {
      return [item];
    }
    const children = filterMenu(item.children, can);
    if (children.length === 0 && !item.route) {
      return [];
    }
    return [{ ...item, children }];
  });
}

/** The route to open for an item: its own, or its first child's. */
export function primaryRoute(item: MenuItem): string | undefined {
  return item.route ?? item.children?.map(primaryRoute).find((route) => !!route);
}

export interface MenuGroup {
  /** Translation key of the section heading, if any. */
  group?: string;
  items: MenuItem[];
}

/** Splits items into consecutive groups by their `group` key, keeping order. */
export function groupMenu(items: MenuItem[]): MenuGroup[] {
  const groups: MenuGroup[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.group === item.group) {
      last.items.push(item);
    } else {
      groups.push({ group: item.group, items: [item] });
    }
  }
  return groups;
}
