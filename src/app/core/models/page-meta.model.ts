export interface BreadcrumbEntry {
  /** Translation key. */
  label: string;
  /** Router link. Defaults to the URL of the route that declares the entry. */
  route?: string;
}

export interface SubTab {
  /** Translation key. */
  label: string;
  icon?: string;
  route: string;
}

/** Chrome a page declares through its route `data`. */
export interface PageMeta {
  /** Translation key. */
  title: string;
  breadcrumb?: BreadcrumbEntry[];
  /** Sub-tab bar items. */
  tabs?: SubTab[];
  /** Shows the Detail toggle in the breadcrumb row. */
  showDetail?: boolean;
  /** Hides the shell chrome (header, sidebar, breadcrumb, bottom bar). */
  fullscreen?: boolean;
}

/** A breadcrumb item after it has been resolved against the router state. */
export interface BreadcrumbItem {
  label: string;
  /** Undefined for the current (last) page. */
  route?: string;
}
