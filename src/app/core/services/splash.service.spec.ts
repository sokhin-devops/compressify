import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { SplashService } from './splash.service';

@Component({ template: 'Home' })
class HomePage {}

describe('SplashService', () => {
  let splash: HTMLElement;

  beforeEach(() => {
    splash = document.createElement('div');
    splash.id = 'app-splash';
    document.body.appendChild(splash);
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [provideRouter([{ path: '', component: HomePage }])],
    });
  });

  afterEach(() => splash.remove());

  it('keeps the start-up screen until the first page has loaded, then fades it out', async () => {
    TestBed.inject(SplashService).hideWhenReady();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(splash.classList.contains('is-leaving')).toBe(false);

    await TestBed.inject(Router).navigateByUrl('/');
    await vi.waitFor(() => expect(splash.classList.contains('is-leaving')).toBe(true));
    await vi.waitFor(() => expect(splash.isConnected).toBe(false));
  });
});
