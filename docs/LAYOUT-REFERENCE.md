# Layout reference: `applayout`

Compressify reuses the shell, design tokens and shared UI of `D:\Project_Learning\applayout`
(read-only reference, never modified). This note records what was found there and how each part is
used in Compressify.

## Stack

`applayout` uses Angular 22 and PrimeNG 22. Compressify uses Angular 21 and PrimeNG 21.1.10 instead,
because PrimeNG 22 needs a paid or Community PrimeUI license key and 21 is the last MIT release (see
README). The stack: standalone components, signals, OnPush everywhere, PrimeNG with an Aura-based preset,
Tailwind CSS 4 + `tailwindcss-primeui` (used instead of PrimeFlex, which PrimeNG no longer develops),
SCSS with shared partials, Transloco for text, Vitest for unit tests.

## Architecture

| Area | Contents | In Compressify |
| --- | --- | --- |
| `core/config` | `APP_OPTIONS` (app name, languages, default layout, header text), `MENU_CONFIG` (main + settings menus), theme presets | Kept; values replaced with Compressify's menus and options |
| `core/models` | `MenuItem`, `PageMeta` (route `data`: title, breadcrumb, sub-tabs, detail, fullscreen), layout types | Kept unchanged |
| `core/services` | `LayoutService` (top/side layout, sidebar, breakpoints), `ThemeService` (runtime primary colour, dark mode with view-transition reveal), `PageMetaService` (route data → title/breadcrumb signals), `MenuService`, `LanguageService`, `SplashService`, `PermissionService` | Kept unchanged |
| `core/utils` | Pure helpers: menu active state, breadcrumb builder, colour palette and WCAG contrast, safe `localStorage` | Kept unchanged |
| `layout/` | `app-shell` (header + sidebar + sub-tabs + breadcrumb + outlet + mobile nav + toast + confirm), `app-header`, `app-sidebar`, `app-menu`/`app-menu-item` (horizontal bar, vertical accordion, collapsed flyout), `mobile-nav` (drawer + bottom bar), `sub-tabs`, `breadcrumb`, `detail-panel`, `settings-layout`, `theme-customizer` | Kept. The header's organisation switcher and demo notifications were replaced by a live **processing activity** popover; the language menu became a one-click EN/KM toggle (hidden when only one language is configured) |
| `shared/ui` | `page-toolbar`, `empty-state`, `stat-card`, `loader`, `confirm-delete`, `data-table`, `chart-card`, `period-selector` | `empty-state`, `stat-card`, `loader`, `confirm-delete` kept; `page-toolbar` kept without the period/filter controls; table, chart and period selector not needed |
| `styles/` | `_tokens.scss` (colours, type scale, radius, shadows, sizes), `_typography.scss` mixins, `_nav.scss` nav-item mixins, `_primeng-theme.ts` preset, `_overrides.scss`, `tailwind.css` (token → utility mapping, layer order) | Kept unchanged, plus a few media-specific tokens |

## Visual identity (preserved)

- **Header:** 48px bar in the primary colour (default green `#69be28`), white text, frosted logo pill,
  labels-only menu with a darker band and underline for the current section; dropdowns attach flush
  under the bar in the header colour.
- **Side layout:** 240px white sidebar (68px collapsed), nav items with a soft primary background and
  a 3px accent bar when active, group headings as small caps.
- **Content:** grey page background `#f4f6f8`, white cards with a 1px border, 10px radius and a hint of
  shadow (`.app-card`), 12px gaps, 16px gutters shared by header, breadcrumb and content.
- **Breadcrumb row** under the header (home icon + route trail) and an optional **sub-tab bar** with a
  primary underline.
- **Type scale:** 11/12/13/14/16/18/22/28px tokens; 400 text, 500 interactive labels, 600 titles.
- **Pastel stat cards** (peach, teal, lavender, sky, mint, pink) and the logo-in-ring **loader**, also
  used by the start-up splash in `index.html`.
- **Responsive:** menu moves into a drawer below `lg`; below `md` a bottom bar shows the first four
  menu items plus "More". The shell is exactly one screen tall; only the content area scrolls.
- **Dark mode** via `.app-dark` on `<html>`, shared by PrimeNG and Tailwind; runtime primary colour
  from one hex value (shades 50–950 generated, contrast-checked).

## Conventions followed

- Pages are standalone, lazy-loaded, default-exported components; they declare their chrome in route
  `data` (`satisfies PageMeta`).
- Component state in signals; `computed()` for derived values; `input()`/`model()`/`output()` APIs.
- Text through translation keys (`public/i18n/en.json`).
- SCSS uses `@use 'typography' as type;` and design-token variables, never raw pixel font sizes.
- Tailwind utilities for layout (`grid`, `flex`, `gap-*`), `app-*` colour utilities from tokens.
