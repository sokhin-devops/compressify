import { ActivatedRouteSnapshot, Data } from '@angular/router';
import { BreadcrumbItem, PageMeta } from '../models/page-meta.model';

/** One level of the activated route tree, flattened for the shell. */
export interface RouteSegment {
  /** Absolute URL of this level, e.g. '/menu-b/item-1'. */
  url: string;
  /** Data declared on this route's own config (not inherited from parents). */
  ownData: Partial<PageMeta>;
  /** Snapshot data, which may include data inherited from parents. */
  data: Partial<PageMeta>;
}

function asPageMeta(data: Data | undefined): Partial<PageMeta> {
  return (data ?? {}) as Partial<PageMeta>;
}

/** Walks the primary route chain from the root to the deepest active child. */
export function collectRouteSegments(root: ActivatedRouteSnapshot): RouteSegment[] {
  const segments: RouteSegment[] = [];
  let route: ActivatedRouteSnapshot | null = root;
  while (route) {
    const path = route.pathFromRoot
      .flatMap((r) => r.url.map((segment) => segment.path))
      .filter((part) => part.length > 0)
      .join('/');
    segments.push({
      url: `/${path}`,
      ownData: asPageMeta(route.routeConfig?.data),
      data: asPageMeta(route.data),
    });
    route = route.firstChild;
  }
  return segments;
}

/** Merges page metadata from the root to the leaf; deeper routes win. */
export function mergePageMeta(segments: RouteSegment[]): Partial<PageMeta> {
  return segments.reduce<Partial<PageMeta>>((meta, segment) => ({ ...meta, ...segment.data }), {});
}

/**
 * Builds the breadcrumb (without the Home item) from each route's own
 * `breadcrumb` entries. Entries without a route link to the URL of the route
 * that declares them; the last item is the current page and never links.
 */
export function buildBreadcrumb(segments: RouteSegment[]): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [];
  for (const segment of segments) {
    for (const entry of segment.ownData.breadcrumb ?? []) {
      if (items[items.length - 1]?.label === entry.label) {
        continue;
      }
      items.push({ label: entry.label, route: entry.route ?? segment.url });
    }
  }
  return items.map((item, index) => (index === items.length - 1 ? { label: item.label } : item));
}
