import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { LanguageService } from '../../core/services/language.service';
import { CapabilitiesService } from '../../media/services/capabilities.service';
import { Preferences, PreferencesService } from '../../media/services/preferences.service';
import { outputFileName } from '../../media/utils/file-name';

interface ToggleRow {
  key: keyof Preferences;
  label: string;
  hint: string;
}

/** App-wide defaults: auto-start, keep originals, parallelism, file names. */
@Component({
  selector: 'app-general-settings',
  imports: [FormsModule, TranslocoPipe, Button, InputText, Select, ToggleSwitch],
  templateUrl: './general-settings.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class GeneralSettingsComponent {
  protected readonly preferences = inject(PreferencesService);
  private readonly capabilities = inject(CapabilitiesService);
  private readonly language = inject(LanguageService);
  protected readonly state = this.preferences.state;

  protected readonly processingToggles: ToggleRow[] = [
    {
      key: 'autoStartImages',
      label: 'settings.autoStartImages',
      hint: 'settings.autoStartImagesHint',
    },
    {
      key: 'autoStartVideos',
      label: 'settings.autoStartVideos',
      hint: 'settings.autoStartVideosHint',
    },
    {
      key: 'keepOriginalIfLarger',
      label: 'settings.keepOriginal',
      hint: 'settings.keepOriginalHint',
    },
    {
      key: 'unloadIdleVideoEngine',
      label: 'settings.unloadEngine',
      hint: 'settings.unloadEngineHint',
    },
  ];

  protected readonly concurrencyOptions = computed(() => [
    {
      value: 0,
      label: this.language.t('settings.concurrencyAuto', {
        count: this.capabilities.defaultParallelism,
      }),
    },
    ...[1, 2, 3, 4, 6, 8].map((value) => ({ value, label: String(value) })),
  ]);

  protected readonly suffixExample = computed(() =>
    outputFileName('holiday-photo.jpg', 'jpg', this.state().fileSuffix),
  );

  protected toggle(key: keyof Preferences, value: boolean): void {
    this.preferences.update({ [key]: value } as Partial<Preferences>);
  }

  protected isOn(key: keyof Preferences): boolean {
    return this.state()[key] === true;
  }

  protected setSuffix(value: string): void {
    this.preferences.update({ fileSuffix: value.slice(0, 40) });
  }
}
