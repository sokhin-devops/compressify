import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { ProgressBar } from 'primeng/progressbar';
import { VideoEngineService } from '../../../media/video/video-engine.service';
import { FileSizePipe } from '../../pipes/file-size.pipe';

/** State of the FFmpeg video engine, with its download progress and a "download now" button. */
@Component({
  selector: 'app-engine-status',
  imports: [TranslocoPipe, Button, ProgressBar, FileSizePipe],
  template: `
    @switch (engine.state()) {
      @case ('ready') {
        <p class="app-note">
          <i class="pi pi-check-circle" aria-hidden="true"></i>
          <span>{{ 'engine.ready' | transloco }}</span>
        </p>
      }
      @case ('loading') {
        <div class="app-note flex-col" role="status">
          <span class="font-medium">{{ 'engine.loading' | transloco }}</span>
          <p-progressbar
            [value]="percent()"
            [showValue]="false"
            [ariaLabel]="'engine.loading' | transloco"
            styleClass="engine-bar"
          />
          <span>{{ engine.loadedBytes() | fileSize }} / {{ engine.totalBytes() | fileSize }}</span>
        </div>
      }
      @default {
        <div class="app-note flex-col">
          <span class="flex gap-2">
            <i
              class="pi"
              [class.pi-download]="engine.state() === 'idle'"
              [class.pi-exclamation-triangle]="engine.state() === 'error'"
              aria-hidden="true"
            ></i>
            <span>
              {{
                (engine.state() === 'error' ? 'engine.error' : 'engine.idle')
                  | transloco: { size: (engine.totalBytes() | fileSize) }
              }}
            </span>
          </span>
          <p-button
            [label]="(engine.state() === 'error' ? 'engine.retry' : 'engine.preload') | transloco"
            icon="pi pi-download"
            size="small"
            severity="secondary"
            [outlined]="true"
            class="self-start"
            (onClick)="preload()"
          />
        </div>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    :host ::ng-deep .engine-bar {
      height: 0.375rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EngineStatusComponent {
  protected readonly engine = inject(VideoEngineService);
  protected readonly percent = computed(() => Math.round(this.engine.loadProgress() * 100));

  protected preload(): void {
    this.engine.ensureLoaded().catch(() => undefined); // State and error are shown above.
  }
}
