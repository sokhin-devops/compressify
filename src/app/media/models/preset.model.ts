export type QualityPreset = 'high' | 'balanced' | 'small' | 'custom';

export interface PresetOption {
  id: QualityPreset;
  /** Translation keys. */
  label: string;
  description: string;
  icon: string;
}

export const QUALITY_PRESET_OPTIONS: PresetOption[] = [
  {
    id: 'high',
    label: 'presets.high',
    description: 'presets.highText',
    icon: 'pi pi-star',
  },
  {
    id: 'balanced',
    label: 'presets.balanced',
    description: 'presets.balancedText',
    icon: 'pi pi-sliders-v',
  },
  {
    id: 'small',
    label: 'presets.small',
    description: 'presets.smallText',
    icon: 'pi pi-arrow-down-left-and-arrow-up-right-to-center',
  },
  {
    id: 'custom',
    label: 'presets.custom',
    description: 'presets.customText',
    icon: 'pi pi-cog',
  },
];
