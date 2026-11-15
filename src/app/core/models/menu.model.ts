export interface MenuItem {
  /** Unique key, e.g. 'menu-a'. */
  id: string;
  /** Translation key, e.g. 'menu.a'. */
  label: string;
  /** primeicons class, e.g. 'pi pi-home'. */
  icon?: string;
  /** Router link. Omit for parents. */
  route?: string;
  /** One level of nesting is enough. */
  children?: MenuItem[];
  badge?: string | number;
  /** Hidden when the user lacks this permission. */
  permission?: string;
  hidden?: boolean;
  /** Section heading (translation key) used by the side layout. */
  group?: string;
}

export type MenuOrientation = 'horizontal' | 'vertical';

export interface MenuConfig {
  main: MenuItem[];
  settings: MenuItem[];
}
