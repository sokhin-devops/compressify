import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { CapabilitiesService } from '../../media/services/capabilities.service';
import { VideoEngineService } from '../../media/video/video-engine.service';
import { EngineStatusComponent } from '../../shared/ui/engine-status/engine-status.component';

interface Capability {
  label: string;
  ok: boolean;
  /** Shown instead of a check mark, e.g. a thread count. */
  value?: string;
  hint: string;
}

/** Privacy, what this browser supports, the video engine, and credits. */
@Component({
  selector: 'app-about-settings',
  imports: [TranslocoPipe, Button, EngineStatusComponent],
  templateUrl: './about-settings.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class AboutSettingsComponent {
  private readonly capabilities = inject(CapabilitiesService);
  protected readonly engine = inject(VideoEngineService);

  protected readonly privacyPoints = [
    { icon: 'pi pi-desktop', text: 'about.privacy1' },
    { icon: 'pi pi-ban', text: 'about.privacy2' },
    { icon: 'pi pi-eye-slash', text: 'about.privacy3' },
    { icon: 'pi pi-database', text: 'about.privacy4' },
  ];

  protected readonly checks = computed<Capability[]>(() => {
    const c = this.capabilities;
    const encodable = c.encodable();
    return [
      {
        label: 'about.capWorkers',
        ok: c.workers && c.offscreenCanvas,
        hint: 'about.capWorkersHint',
      },
      { label: 'about.capWasm', ok: c.webAssembly, hint: 'about.capWasmHint' },
      { label: 'about.capWebp', ok: encodable.has('image/webp'), hint: 'about.capWebpHint' },
      { label: 'about.capAvif', ok: encodable.has('image/avif'), hint: 'about.capAvifHint' },
      { label: 'about.capPng', ok: c.compressionStream, hint: 'about.capPngHint' },
      {
        label: 'about.capThreads',
        ok: true,
        value: String(c.threads),
        hint: 'about.capThreadsHint',
      },
    ];
  });
}
