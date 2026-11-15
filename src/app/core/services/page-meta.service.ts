import { Injectable, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { combineLatest, filter, map, switchMap } from 'rxjs';
import { APP_OPTIONS } from '../config/app-options.config';
import { buildBreadcrumb, collectRouteSegments, mergePageMeta } from '../utils/breadcrumb.utils';

/**
 * Reads route `data` (PageMeta) after every navigation and exposes the URL,
 * merged page metadata and breadcrumb as signals. Also keeps document.title
 * in sync with the page title and the active language.
 */
@Injectable({ providedIn: 'root' })
export class PageMetaService {
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly title = inject(Title);
  private readonly appName = inject(APP_OPTIONS).appName;

  private readonly navigation = toSignal(
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)),
    { initialValue: null },
  );

  /** Current URL (after redirects). */
  readonly url = computed(() => {
    this.navigation();
    return this.router.url;
  });

  private readonly segments = computed(() => {
    this.navigation();
    return collectRouteSegments(this.router.routerState.snapshot.root);
  });

  readonly meta = computed(() => mergePageMeta(this.segments()));
  readonly breadcrumb = computed(() => buildBreadcrumb(this.segments()));

  constructor() {
    toObservable(this.meta)
      .pipe(
        map((meta) => meta.title),
        switchMap((key) =>
          combineLatest([
            this.transloco.selectTranslate<string>(key ?? this.appName),
            this.transloco.selectTranslate<string>(this.appName),
          ]),
        ),
      )
      .subscribe(([page, app]) => this.title.setTitle(page === app ? app : `${page} · ${app}`));
  }
}
