import { ApplicationRef, DOCUMENT, Injectable, inject } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  Router,
} from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { catchError, filter, firstValueFrom, map, of, take } from 'rxjs';

/** Never keep the start-up screen longer than this, even if something hangs. */
const MAX_WAIT_MS = 20_000;
/** Same as the opacity transition of .app-splash in index.html. */
const FADE_MS = 300;

/**
 * Hides the start-up screen from index.html (#app-splash) once the app is
 * ready to show: the first page has loaded and rendered, its translations are
 * in, and the fonts it uses (text and icons) have loaded. Then the screen fades
 * out over the finished page, so the user never sees an empty header or content.
 */
@Injectable({ providedIn: 'root' })
export class SplashService {
  private readonly document = inject(DOCUMENT);
  private readonly appRef = inject(ApplicationRef);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);

  /** Call once at start-up (app.config.ts does). */
  hideWhenReady(): void {
    const splash = this.document.getElementById('app-splash');
    if (!splash) return;

    const timeout = new Promise<void>((resolve) => setTimeout(resolve, MAX_WAIT_MS));
    void Promise.race([this.whenReady(), timeout]).then(() => this.hide(splash));
  }

  private async whenReady(): Promise<void> {
    // The first navigation ends (or fails) once the page's lazy code is loaded.
    const firstPage = firstValueFrom(
      this.router.events.pipe(
        filter(
          (event) =>
            event instanceof NavigationEnd ||
            event instanceof NavigationCancel ||
            event instanceof NavigationError ||
            event instanceof NavigationSkipped,
        ),
        take(1),
        map(() => undefined),
      ),
    );
    const translations = firstValueFrom(
      this.transloco.load(this.transloco.getActiveLang()).pipe(
        map(() => undefined),
        catchError(() => of(undefined)),
      ),
    );
    await Promise.all([firstPage, translations]);
    // Wait until rendering and its HTTP calls settle, then for the fonts that
    // render started loading (Khmer font, icon font).
    await this.appRef.whenStable();
    await nextFrame();
    await this.document.fonts?.ready;
  }

  private hide(splash: HTMLElement): void {
    splash.classList.add('is-leaving');
    setTimeout(() => splash.remove(), FADE_MS);
  }
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}
