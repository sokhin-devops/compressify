import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PageMeta } from '../models/page-meta.model';
import {
  RouteSegment,
  buildBreadcrumb,
  collectRouteSegments,
  mergePageMeta,
} from './breadcrumb.utils';

const segment = (url: string, data: Partial<PageMeta> = {}, inherited = data): RouteSegment => ({
  url,
  ownData: data,
  data: inherited,
});

describe('breadcrumb utils', () => {
  describe('buildBreadcrumb', () => {
    it('links every level to its own URL and leaves the current page unlinked', () => {
      const items = buildBreadcrumb([
        segment('/'),
        segment('/menu-b', { breadcrumb: [{ label: 'menu.b' }] }),
        segment('/menu-b/item-1', { breadcrumb: [{ label: 'menu.b1' }] }),
      ]);
      expect(items).toEqual([{ label: 'menu.b', route: '/menu-b' }, { label: 'menu.b1' }]);
    });

    it('keeps an explicit route on an entry', () => {
      const items = buildBreadcrumb([
        segment('/x', { breadcrumb: [{ label: 'parent', route: '/somewhere' }, { label: 'x' }] }),
      ]);
      expect(items).toEqual([{ label: 'parent', route: '/somewhere' }, { label: 'x' }]);
    });

    it('skips a label repeated by the next level', () => {
      const items = buildBreadcrumb([
        segment('/settings', { breadcrumb: [{ label: 'setting.title' }] }),
        segment('/settings', { breadcrumb: [{ label: 'setting.title' }] }),
        segment('/settings/a', { breadcrumb: [{ label: 'setting.a' }] }),
      ]);
      expect(items.map((item) => item.label)).toEqual(['setting.title', 'setting.a']);
    });

    it('returns an empty list when no route declares a breadcrumb', () => {
      expect(buildBreadcrumb([segment('/'), segment('/page-a', { title: 'page.a' })])).toEqual([]);
    });
  });

  it('mergePageMeta lets deeper routes win', () => {
    const meta = mergePageMeta([
      segment('/menu-b', { title: 'menu.b', showDetail: true }),
      segment('/menu-b/item-1', { title: 'menu.b1' }),
    ]);
    expect(meta).toEqual({ title: 'menu.b1', showDetail: true });
  });

  describe('with the router', () => {
    @Component({ template: '' })
    class BlankComponent {}

    beforeEach(() => {
      TestBed.configureTestingModule({
        providers: [
          provideRouter([
            {
              path: 'menu-b',
              data: { title: 'menu.b', breadcrumb: [{ label: 'menu.b' }], showDetail: true },
              children: [
                {
                  path: 'item-1',
                  component: BlankComponent,
                  data: { title: 'menu.b1', breadcrumb: [{ label: 'menu.b1' }] },
                },
              ],
            },
          ]),
        ],
      });
    });

    it('builds the breadcrumb and page meta from the activated routes', async () => {
      await RouterTestingHarness.create('/menu-b/item-1');
      const segments = collectRouteSegments(TestBed.inject(Router).routerState.snapshot.root);

      expect(segments.map((s) => s.url)).toEqual(['/', '/menu-b', '/menu-b/item-1']);
      expect(buildBreadcrumb(segments)).toEqual([
        { label: 'menu.b', route: '/menu-b' },
        { label: 'menu.b1' },
      ]);
      expect(mergePageMeta(segments)).toMatchObject({ title: 'menu.b1', showDetail: true });
    });
  });
});
