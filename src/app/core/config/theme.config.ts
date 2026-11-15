import { ThemePreset } from '../models/layout.model';

/** Compressify's brand green; also the production colour (the theme picker is dev-only). */
export const DEFAULT_PRIMARY = '#2a8f06';
export const DANGER_COLOR = '#e5484d';

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'green', label: 'theme.colors.green', hex: DEFAULT_PRIMARY },
  { id: 'blue', label: 'theme.colors.blue', hex: '#2563eb' },
  { id: 'indigo', label: 'theme.colors.indigo', hex: '#4f46e5' },
  { id: 'purple', label: 'theme.colors.purple', hex: '#7c3aed' },
  { id: 'pink', label: 'theme.colors.pink', hex: '#db2777' },
  { id: 'red', label: 'theme.colors.red', hex: '#dc2626' },
  { id: 'orange', label: 'theme.colors.orange', hex: '#ea580c' },
  { id: 'teal', label: 'theme.colors.teal', hex: '#0d9488' },
];
