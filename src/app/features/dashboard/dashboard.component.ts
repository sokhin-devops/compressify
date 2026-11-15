import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { Tag } from 'primeng/tag';
import { TOOLS, toolById } from '../../core/config/tools.config';
import { LanguageService } from '../../core/services/language.service';
import { HistoryService } from '../../media/services/history.service';
import { formatBytes, savedRatio } from '../../media/utils/format';
import { FileSizePipe } from '../../shared/pipes/file-size.pipe';
import { ConfirmDeleteService } from '../../shared/ui/confirm-delete/confirm-delete.service';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { StatCardComponent, StatTone } from '../../shared/ui/stat-card/stat-card.component';

interface Step {
  icon: string;
  title: string;
  text: string;
}

const STEPS: Step[] = [
  { icon: 'pi pi-cloud-upload', title: 'dashboard.step1Title', text: 'dashboard.step1Text' },
  { icon: 'pi pi-sliders-h', title: 'dashboard.step2Title', text: 'dashboard.step2Text' },
  { icon: 'pi pi-download', title: 'dashboard.step3Title', text: 'dashboard.step3Text' },
];

function relativeTime(at: number, now: number, locale: string): string {
  const seconds = Math.round((at - now) / 1000);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  }
  return format.format(0, 'second');
}

/** Overview: how to start, lifetime totals, the tools and recent activity. */
@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    TranslocoPipe,
    Button,
    Tag,
    FileSizePipe,
    EmptyStateComponent,
    StatCardComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class DashboardComponent {
  private readonly history = inject(HistoryService);
  private readonly language = inject(LanguageService);
  private readonly confirm = inject(ConfirmDeleteService);

  protected readonly steps = STEPS;
  protected readonly tools = TOOLS;
  protected readonly introOpen = signal(true);

  protected readonly stats = computed(() => {
    const state = this.history.state();
    const locale = this.language.current();
    const number = new Intl.NumberFormat(locale);
    const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
    const stats: { label: string; icon: string; tone: StatTone; value: string }[] = [
      {
        label: this.language.t('dashboard.statFiles'),
        icon: 'pi pi-file',
        tone: 'sky',
        value: number.format(state.files),
      },
      {
        label: this.language.t('dashboard.statSaved'),
        icon: 'pi pi-database',
        tone: 'mint',
        value: formatBytes(this.history.savedBytes(), locale),
      },
      {
        label: this.language.t('dashboard.statAverage'),
        icon: 'pi pi-percentage',
        tone: 'peach',
        value: percent.format(this.history.savedRatio()),
      },
      {
        label: this.language.t('dashboard.statKinds'),
        icon: 'pi pi-images',
        tone: 'lavender',
        value: `${number.format(state.images)} / ${number.format(state.videos)}`,
      },
    ];
    return stats;
  });

  protected readonly recent = computed(() => {
    const now = Date.now();
    const locale = this.language.current();
    return this.history.recent().map((entry) => {
      const ratio = savedRatio(entry.inputSize, entry.outputSize);
      return {
        ...entry,
        toolLabel: toolById(entry.tool)?.label ?? 'app.name',
        icon: entry.kind === 'image' ? 'pi pi-image' : 'pi pi-video',
        when: relativeTime(entry.at, now, locale),
        saved: ratio > 0.005 ? `−${Math.round(ratio * 100)}%` : null,
      };
    });
  });

  protected async clearHistory(): Promise<void> {
    const confirmed = await this.confirm.ask({
      header: 'dashboard.clearHistory',
      message: 'dashboard.clearHistoryMessage',
      acceptLabel: 'dashboard.clearHistory',
      icon: 'pi pi-history',
    });
    if (confirmed) this.history.clear();
  }
}
